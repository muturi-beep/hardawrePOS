import {
  BadRequestException, Body, Controller, Get, Injectable,
  Module, NotFoundException, Param, Patch, Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model, Types, isValidObjectId } from "mongoose";
import { AuthGuard, JwtUser, Me, Role, Roles } from "./common";
import { CreateCustomerDto, CreateCustomerPaymentDto, UpdateCustomerDto } from "./dto";
import {
  Customer, CustomerSchema, CustomerTransaction, CustomerTransactionSchema,
} from "./schemas";

@Injectable()
export class CustomersService {
  constructor(
    @InjectModel(Customer.name) private customers: Model<Customer>,
    @InjectModel(CustomerTransaction.name) private txns: Model<CustomerTransaction>,
  ) {}

  async list(tenantId: string) {
    const customers = await this.customers.find({ tenantId }).sort({ name: 1 }).lean();
    if (customers.length === 0) return [];
    const ids = customers.map((c) => c._id);
        const bals = await this.txns.aggregate([
      { $match: { tenantId, customerId: { $in: ids.map(String) } } },
      { $group: {
        _id: "$customerId",
        charges: { $sum: { $cond: [{ $eq: ["$type", "charge"] }, "$amount", 0] } },
        payments: { $sum: { $cond: [{ $eq: ["$type", "payment"] }, "$amount", 0] } },
      } },
    ]);
    const balMap = new Map<string, number>(
      bals.map((b: any) => [String(b._id), b.charges - b.payments]),
    );
    return customers.map((c) => {
      const balance = Number((balMap.get(String(c._id)) ?? 0).toFixed(2));
      const limit = (c as any).creditLimit ?? 0;
      return {
        ...c,
        balance,
        availableCredit: Math.max(0, Number((limit - balance).toFixed(2))),
      };
    });
  }

  async create(tenantId: string, d: CreateCustomerDto) {
    return this.customers.create({
      tenantId,
      name: d.name.trim(),
      contactPerson: d.contactPerson?.trim() || undefined,
      phone: d.phone?.trim() || undefined,
      email: d.email?.trim().toLowerCase() || undefined,
      creditLimit: d.creditLimit ?? 0,
    });
  }

  async update(tenantId: string, id: string, d: UpdateCustomerDto) {
    if (!isValidObjectId(id)) throw new BadRequestException("Bad customer id.");
    const patch: any = {};
    if (d.name !== undefined) patch.name = d.name.trim();
    if (d.contactPerson !== undefined) patch.contactPerson = d.contactPerson.trim() || undefined;
    if (d.phone !== undefined) patch.phone = d.phone.trim() || undefined;
    if (d.email !== undefined) patch.email = d.email.trim().toLowerCase() || undefined;
    if (d.creditLimit !== undefined) patch.creditLimit = d.creditLimit;
    if (d.active !== undefined) patch.active = d.active;
    const c = await this.customers.findOneAndUpdate({ _id: id, tenantId }, patch, { new: true });
    if (!c) throw new NotFoundException("Customer not found.");
    return c;
  }

  async transactions(tenantId: string, customerId: string) {
    if (!isValidObjectId(customerId)) throw new BadRequestException("Bad customer id.");
    const c = await this.customers.findOne({ _id: customerId, tenantId });
    if (!c) throw new NotFoundException("Customer not found.");
    return this.txns.find({ tenantId, customerId }).sort({ createdAt: -1 }).limit(200).lean();
  }

  async recordPayment(tenantId: string, me: JwtUser, customerId: string, d: CreateCustomerPaymentDto) {
    if (!isValidObjectId(customerId)) throw new BadRequestException("Bad customer id.");
    const c = await this.customers.findOne({ _id: customerId, tenantId });
    if (!c) throw new NotFoundException("Customer not found.");
    const t = await this.txns.create({
      tenantId,
      customerId,
      type: "payment",
      amount: d.amount,
      note: d.note?.trim() || undefined,
      recordedBy: me.sub,
    });
    // compute balance after
        const agg = await this.txns.aggregate([
      { $match: { tenantId, customerId: String(c._id) } },
      { $group: {
        _id: null,
        charges: { $sum: { $cond: [{ $eq: ["$type", "charge"] }, "$amount", 0] } },
        payments: { $sum: { $cond: [{ $eq: ["$type", "payment"] }, "$amount", 0] } },
      } },
    ]);
    const balanceAfter = agg[0] ? Number((agg[0].charges - agg[0].payments).toFixed(2)) : 0;
    return { ...t.toObject(), balanceAfter };
  }
}

@Controller("customers")
@UseGuards(AuthGuard)
export class CustomersController {
  constructor(private s: CustomersService) {}

  @Get()
  list(@Me() me: JwtUser) { return this.s.list(me.tenantId); }

  @Roles(Role.OwnerManager)
  @Post()
  create(@Me() me: JwtUser, @Body() d: CreateCustomerDto) {
    return this.s.create(me.tenantId, d);
  }

  @Roles(Role.OwnerManager)
  @Patch(":id")
  update(@Me() me: JwtUser, @Param("id") id: string, @Body() d: UpdateCustomerDto) {
    return this.s.update(me.tenantId, id, d);
  }

  @Get(":id/transactions")
  transactions(@Me() me: JwtUser, @Param("id") id: string) {
    return this.s.transactions(me.tenantId, id);
  }

  @Roles(Role.OwnerManager, Role.Cashier)
  @Post(":id/payments")
  payment(@Me() me: JwtUser, @Param("id") id: string, @Body() d: CreateCustomerPaymentDto) {
    return this.s.recordPayment(me.tenantId, me, id, d);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Customer.name, schema: CustomerSchema },
    { name: CustomerTransaction.name, schema: CustomerTransactionSchema },
  ])],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class CustomersModule {}