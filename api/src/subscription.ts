import {
  BadRequestException, Body, CanActivate, Controller, ExecutionContext,
  Get, HttpException, HttpStatus, Injectable, Module, NotFoundException,
  Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { JwtService } from "@nestjs/jwt";
import { AuthGuard, JwtUser, Me, Role, Roles } from "./common";
import { ConfirmPaymentDto } from "./dto";
import { Branch, BranchSchema, Tenant, TenantSchema } from "./schemas";

export const TIER_PRICES: Record<string, number> = {
  tier_2000: 2000,
  tier_5000: 5000,
  tier_10000: 10000,
  enterprise: 0, // handled via contact
};

export function tierForBranchCount(count: number): string {
  if (count <= 2) return "tier_2000";
  if (count <= 5) return "tier_5000";
  if (count <= 10) return "tier_10000";
  return "enterprise";
}

const GRACE_DAYS = 7;
const CYCLE_DAYS = 30;
const DAY_MS = 86400000;

@Injectable()
export class SubscriptionService {
  constructor(
    @InjectModel(Tenant.name) private tenants: Model<Tenant>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
  ) {}

  private defaultSubscription(now: Date) {
    return {
      trialEndsAt: new Date(now.getTime() + CYCLE_DAYS * DAY_MS),
      paidThrough: null,
      lastPaymentAt: null,
      lastPaymentAmount: 0,
      lastPaymentNote: "",
    };
  }

  async getStatus(tenantId: string) {
    let tenant = await this.tenants.findById(tenantId).lean();
    if (!tenant) throw new NotFoundException("Tenant not found.");

    // Backfill subscription for tenants created before this feature existed.
    // Give them a fresh 30-day trial from now so nothing breaks unexpectedly.
    if (!tenant.subscription) {
      const now = new Date();
      const sub = this.defaultSubscription(now);
      await this.tenants.updateOne({ _id: tenantId }, { subscription: sub });
      tenant = { ...tenant, subscription: sub } as any;
    }

    const branchCount = await this.branches.countDocuments({ tenantId });
    const plan = tierForBranchCount(branchCount);
    const planPrice = TIER_PRICES[plan];

    const now = new Date();
    const sub: any = tenant.subscription;
    const trialEndsAt = new Date(sub.trialEndsAt);
    const paidThrough = sub.paidThrough ? new Date(sub.paidThrough) : null;

    // Status precedence: active (paid) > trial > grace > past_due
    let status: string;
    if (paidThrough && now <= paidThrough) {
      status = "active";
    } else if (now <= trialEndsAt) {
      status = "trial";
    } else {
      const dueDate = paidThrough ?? trialEndsAt;
      const graceEnd = new Date(dueDate.getTime() + GRACE_DAYS * DAY_MS);
      status = now <= graceEnd ? "grace" : "past_due";
    }

    const enterpriseApproved = !!(sub as any).enterpriseApproved;
    const requiresContact = plan === "enterprise" && !enterpriseApproved;
    const amountDue = status === "trial" || requiresContact ? 0 : planPrice;

    // Next payment date = when the current (trial or paid) period ends
    let nextPaymentDate: Date;
    if (status === "active") nextPaymentDate = paidThrough!;
    else if (status === "trial") nextPaymentDate = trialEndsAt;
    else nextPaymentDate = paidThrough ?? trialEndsAt;

    const daysRemaining = Math.max(
      0,
      Math.ceil((nextPaymentDate.getTime() - now.getTime()) / DAY_MS),
    );
    const graceEnd =
      status === "grace"
        ? new Date((paidThrough ?? trialEndsAt).getTime() + GRACE_DAYS * DAY_MS)
        : null;
    const graceDaysRemaining = graceEnd
      ? Math.max(0, Math.ceil((graceEnd.getTime() - now.getTime()) / DAY_MS))
      : 0;

    return {
      plan,
      planPrice,
      amountDue,
      requiresContact,
      enterpriseApproved,
      status,
      trialEndsAt,
      paidThrough,
      lastPaymentAt: sub.lastPaymentAt,
      lastPaymentAmount: sub.lastPaymentAmount,
      lastPaymentNote: sub.lastPaymentNote,
      nextPaymentDate,
      daysRemaining,
      graceEnd,
      graceDaysRemaining,
      branchCount,
      currency: "KES",
    };
  }

  async confirmPayment(tenantId: string, amount: number, note?: string) {
    const tenant = await this.tenants.findById(tenantId).lean();
    if (!tenant) throw new NotFoundException("Tenant not found.");

    const branchCount = await this.branches.countDocuments({ tenantId });
    const plan = tierForBranchCount(branchCount);

    if (plan === "enterprise")
      throw new BadRequestException(
        "Enterprise plans (11+ branches) require a call. Dial 0792 705 999.",
      );

    const tierPrice = TIER_PRICES[plan];
    if (tierPrice === 0)
      throw new BadRequestException("Invalid subscription tier.");
    if (amount < tierPrice)
      throw new BadRequestException(
        `Minimum payment for ${branchCount} branch${branchCount === 1 ? "" : "es"} is ${tierPrice} KES.`,
      );

    const sub: any = tenant.subscription ?? this.defaultSubscription(new Date());
    const now = new Date();
    const trialEndsAt = new Date(sub.trialEndsAt);
    const paidThrough = sub.paidThrough ? new Date(sub.paidThrough) : null;

    // Compute the base date to extend from:
    //  - active (paidThrough > now): extend from paidThrough
    //  - in trial (no paidThrough, now <= trialEndsAt): prepay cycle 2 → base = trialEndsAt
    //  - grace / past_due: reset from now
    let base: Date;
    if (paidThrough && paidThrough > now) base = paidThrough;
    else if (!paidThrough && now <= trialEndsAt) base = trialEndsAt;
    else base = now;

    const cyclesBought = Math.floor(amount / tierPrice);
    const newPaidThrough = new Date(base.getTime() + cyclesBought * CYCLE_DAYS * DAY_MS);

    await this.tenants.updateOne(
      { _id: tenantId },
      {
        "subscription.trialEndsAt": sub.trialEndsAt ?? this.defaultSubscription(now).trialEndsAt,
        "subscription.paidThrough": newPaidThrough,
        "subscription.lastPaymentAt": now,
        "subscription.lastPaymentAmount": amount,
        "subscription.lastPaymentNote": note || "",
      },
    );

    return this.getStatus(tenantId);
  }

    async canAddBranch(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const count = await this.branches.countDocuments({ tenantId });
    if (count < 10) return { allowed: true };
    const tenant = await this.tenants.findById(tenantId).lean();
    const approved = !!(tenant as any)?.subscription?.enterpriseApproved;
    if (approved) return { allowed: true };
    return {
      allowed: false,
      message:
        "You've reached 10 branches (our Enterprise tier). Call 0792 705 999 to arrange pricing for more branches.",
    };
  }

  async isBlocked(tenantId: string): Promise<boolean> {
    const s = await this.getStatus(tenantId);
    return s.status === "past_due";
  }
}

// Global guard: blocks writes when the tenant's subscription is past_due.
// GET, /auth/*, and /subscription/* are always allowed so users can log in and pay.
@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private subs: SubscriptionService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();

    if (req.method === "GET") return true;

    const path: string = req.path || req.url || "";
    if (
      path.startsWith("/api/auth") ||
      path.startsWith("/api/subscription")
    ) {
      return true;
    }

    let me: any = req.user;
    if (!me) {
      const h = req.headers.authorization ?? "";
      if (!h.startsWith("Bearer ")) return true; // AuthGuard will reject 401
      try {
        me = this.jwt.verify(h.slice(7));
      } catch {
        return true; // AuthGuard handles 401
      }
    }
    if (!me?.tenantId) return true;

    const s = await this.subs.getStatus(me.tenantId);
    if (s.status === "past_due") {
      throw new HttpException(
        {
          statusCode: 402,
          message:
            "Subscription expired. Renew to continue. " +
            "Contact 0792 705 999 if you need help.",
          plan: s.plan,
          amountDue: s.planPrice,
          paidThrough: s.paidThrough,
          nextPaymentDate: s.nextPaymentDate,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
    return true;
  }
}

@Controller("subscription")
@UseGuards(AuthGuard)
export class SubscriptionController {
  constructor(private s: SubscriptionService) {}

  @Get()
  status(@Me() me: JwtUser) {
    return this.s.getStatus(me.tenantId);
  }

  @Roles(Role.OwnerManager)
  @Post("confirm-payment")
  confirm(@Me() me: JwtUser, @Body() d: ConfirmPaymentDto) {
    return this.s.confirmPayment(me.tenantId, d.amount, d.note);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Tenant.name, schema: TenantSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
  controllers: [SubscriptionController],
  providers: [SubscriptionService, SubscriptionGuard],
  exports: [SubscriptionService, SubscriptionGuard],
})
export class SubscriptionModule {}