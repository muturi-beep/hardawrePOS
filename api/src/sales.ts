import {
  BadRequestException, Body, Controller, ForbiddenException, Get,
  Injectable, Module, Post, Query, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { AuthGuard, JwtUser, Me, Role } from "./common";
import { CreateSaleDto } from "./dto";
import {
  Branch, BranchSchema, Customer, CustomerSchema,
  CustomerTransaction, CustomerTransactionSchema,
  Product, ProductSchema, Sale, SaleSchema, User, UserSchema,
} from "./schemas";

@Injectable()
export class SalesService {
  constructor(
    @InjectModel(Sale.name) private sales: Model<Sale>,
    @InjectModel(Product.name) private products: Model<Product>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(Customer.name) private customers: Model<Customer>,
    @InjectModel(CustomerTransaction.name) private customerTxns: Model<CustomerTransaction>,
  ) {}

  async create(tenantId: string, me: JwtUser, d: CreateSaleDto) {
    // 1. Validate branch
    const branch = await this.branches.findOne({ _id: d.branchId, tenantId });
    if (!branch) throw new BadRequestException("Pick a branch from your own business.");
    if (me.role !== Role.OwnerManager && !me.branchIds.includes(d.branchId))
      throw new ForbiddenException("You can only sell from your own branch.");

    // 2. Validate items + snapshot prices/names
    const productIds = d.items.map((i) => i.productId);
    const products = await this.products.find({ _id: { $in: productIds }, tenantId });
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const saleItems: any[] = [];
    const needed = new Map<string, number>();
    let total = 0;

    for (const it of d.items) {
      const p = productMap.get(String(it.productId));
      if (!p) throw new BadRequestException(`Product not found: ${it.productId}`);
      if (it.uomIndex < 0 || it.uomIndex >= p.uoms.length)
        throw new BadRequestException(`Invalid unit selected for ${p.name}`);
      const uom = p.uoms[it.uomIndex];
      const disc = it.disc ?? 0;
      const lineTotal = Number((uom.price * it.qty * (1 - disc / 100)).toFixed(2));
      saleItems.push({
        productId: p._id,
        sku: p.sku,
        name: p.name,
        uom: uom.u,
        unitPrice: uom.price,
        qty: it.qty,
        disc,
        lineTotal,
      });
      needed.set(String(p._id), (needed.get(String(p._id)) ?? 0) + it.qty);
      total += lineTotal;
    }
    total = Number(total.toFixed(2));

    // 3. Validate payments
    const payments = {
      cash: d.payments.cash ?? 0,
      mobile: d.payments.mobile ?? 0,
      card: d.payments.card ?? 0,
      credit: d.payments.credit ?? 0,
    };
    const paid = Number((payments.cash + payments.mobile + payments.card + payments.credit).toFixed(2));
    if (paid < total - 0.01)
      throw new BadRequestException(`Payment short: paid ${paid}, need ${total}.`);
    const change = Number(Math.max(0, paid - total).toFixed(2));

    // 3.5. Customer + credit validation
    let customerName = d.customerName?.trim() || undefined;
    let customerDoc: any = null;
    if (d.customerId) {
      customerDoc = await this.customers.findOne({ _id: d.customerId, tenantId });
      if (!customerDoc) throw new BadRequestException("Customer not found.");
      customerName = customerDoc.name;
    }
    if (payments.credit > 0) {
      if (!customerDoc)
        throw new BadRequestException("Credit sales need a customer account.");
        const balAgg = await this.customerTxns.aggregate([
        { $match: { tenantId, customerId: String(customerDoc._id) } },
        { $group: {
          _id: null,
          charges: { $sum: { $cond: [{ $eq: ["$type", "charge"] }, "$amount", 0] } },
          payments: { $sum: { $cond: [{ $eq: ["$type", "payment"] }, "$amount", 0] } },
        } },
      ]);
      const currentBalance = balAgg[0] ? balAgg[0].charges - balAgg[0].payments : 0;
      const newBalance = currentBalance + payments.credit;
      const limit = customerDoc.creditLimit ?? 0;
      if (newBalance > limit) {
        const available = Math.max(0, limit - currentBalance);
        throw new BadRequestException(
          `Credit limit exceeded. Limit: ${limit}, current balance: ${currentBalance}, available: ${available}.`,
        );
      }
    }

    // 4. Availability check
    for (const [pid, qty] of needed) {
      const p = productMap.get(pid)!;
      const avail = p.stockByBranch?.get(d.branchId) ?? 0;
      if (avail < qty)
        throw new BadRequestException(
          `Not enough stock for ${p.name} at this branch (need ${qty}, have ${avail}).`,
        );
    }

    // 5. Atomic deduction per product
    for (const [pid, qty] of needed) {
      const res = await this.products.findOneAndUpdate(
        { _id: pid, tenantId, [`stockByBranch.${d.branchId}`]: { $gte: qty } },
        { $inc: { [`stockByBranch.${d.branchId}`]: -qty } },
        { new: true },
      );
      if (!res) throw new BadRequestException("Stock changed during sale — please retry.");
    }

    // 6. Cashier name snapshot
    const cashier = await this.users.findById(me.sub).select("name").lean();
    const cashierName = String((cashier as any)?.name || "").trim() || "Cashier";

    // 7. Create sale record
    const sale = await this.sales.create({
      tenantId,
      branchId: d.branchId,
      cashierId: me.sub,
      cashierName,
      items: saleItems,
      total,
      payments,
      paid,
      change,
      customerName,
      customerId: customerDoc?._id,
    });

        // 8. Charge customer if credit was used
    if (payments.credit > 0 && customerDoc) {
      await this.customerTxns.create({
        tenantId,
        customerId: d.customerId,
        type: "charge",
        amount: payments.credit,
        saleId: sale._id,
        ref: String(sale._id).slice(-6).toUpperCase(),
        recordedBy: me.sub,
      });
    }

    return sale;
  }

  async list(tenantId: string, me: JwtUser, opts: { branchId?: string; from?: string; to?: string } = {}) {
    const filter: any = { tenantId };
    if (opts.branchId) filter.branchId = opts.branchId;
    if (opts.from || opts.to) {
      filter.createdAt = {};
      if (opts.from) filter.createdAt.$gte = new Date(opts.from);
      if (opts.to) filter.createdAt.$lte = new Date(opts.to);
    }
    if (me.role !== Role.OwnerManager) {
      if (!filter.branchId) filter.branchId = { $in: me.branchIds };
      else if (!me.branchIds.includes(filter.branchId))
        throw new ForbiddenException("Not your branch.");
    }
    return this.sales.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  }

  async summary(tenantId: string, me: JwtUser, from?: string, to?: string, branchId?: string) {
    const filter: any = { tenantId };
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }
    if (branchId) {
      const b = await this.branches.findOne({ _id: branchId, tenantId });
      if (!b) throw new BadRequestException("Unknown branch.");
      filter.branchId = branchId;
    }
    if (me.role !== Role.OwnerManager) {
      if (!filter.branchId) filter.branchId = { $in: me.branchIds };
      else if (!me.branchIds.includes(filter.branchId))
        throw new ForbiddenException("Not your branch.");
    }
    const rows = await this.sales.aggregate([
      { $match: filter },
      { $group: { _id: "$branchId", revenue: { $sum: "$total" }, salesCount: { $sum: 1 } } },
    ]);
    const revenue = rows.reduce((s, r) => s + r.revenue, 0);
    const salesCount = rows.reduce((s, r) => s + r.salesCount, 0);
    return {
      revenue: Number(revenue.toFixed(2)),
      salesCount,
      byBranch: rows.map((r) => ({
        branchId: String(r._id),
        revenue: Number(r.revenue.toFixed(2)),
        salesCount: r.salesCount,
      })),
    };
  }
}

@Controller("sales")
@UseGuards(AuthGuard)
export class SalesController {
  constructor(private s: SalesService) {}

  @Get()
  list(
    @Me() me: JwtUser,
    @Query("branchId") branchId?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    return this.s.list(me.tenantId, me, { branchId, from, to });
  }

  @Get("summary")
  summary(
    @Me() me: JwtUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("branchId") branchId?: string,
  ) {
    return this.s.summary(me.tenantId, me, from, to, branchId);
  }

  @Post()
  create(@Me() me: JwtUser, @Body() d: CreateSaleDto) {
    return this.s.create(me.tenantId, me, d);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Sale.name, schema: SaleSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Branch.name, schema: BranchSchema },
      { name: User.name, schema: UserSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: CustomerTransaction.name, schema: CustomerTransactionSchema },
    ]),
  ],
  controllers: [SalesController],
  providers: [SalesService],
})
export class SalesModule {}