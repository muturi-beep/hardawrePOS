import {
  BadRequestException, Body, Controller, ForbiddenException, Get,
  Injectable, Module, NotFoundException, Param, Patch, Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model, isValidObjectId } from "mongoose";
import { AuthGuard, Me, Role } from "./common";
import { CreateTransferDto } from "./dto";
import {
  Branch, BranchSchema, Product, ProductSchema, Transfer, TransferSchema,
} from "./schemas";

@Injectable()
export class TransfersService {
  constructor(
    @InjectModel(Transfer.name) private transfers: Model<Transfer>,
    @InjectModel(Product.name) private products: Model<Product>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
  ) {}

  private touchesMyBranch(me: any, t: Transfer) {
    if (me.role === Role.OwnerManager) return true;
    const ids: string[] = me.branchIds || [];
    return ids.includes(String(t.fromBranchId)) || ids.includes(String(t.toBranchId));
  }

  async list(me: any) {
    const filter: any = { tenantId: me.tenantId };
    if (me.role !== Role.OwnerManager) {
      filter.$or = [
        { fromBranchId: { $in: me.branchIds } },
        { toBranchId: { $in: me.branchIds } },
      ];
    }
    return this.transfers.find(filter).sort({ createdAt: -1 }).lean();
  }

  async create(tenantId: string, me: any, d: CreateTransferDto) {
    if (d.fromBranchId === d.toBranchId)
      throw new BadRequestException("Pick two different branches.");

    // Staff can only touch branches they belong to
    if (me.role !== Role.OwnerManager) {
      const ids: string[] = me.branchIds || [];
      if (!ids.includes(d.fromBranchId) && !ids.includes(d.toBranchId))
        throw new ForbiddenException("Not your branch.");
    }

    // Validate both branches belong to this tenant
    const found = await this.branches.countDocuments({
      _id: { $in: [d.fromBranchId, d.toBranchId] }, tenantId,
    });
    if (found !== 2)
      throw new BadRequestException("Pick branches from your own business.");

    // Product exists + source has enough (pre-check; real deduct happens on dispatch)
    const p = await this.products.findOne({ _id: d.productId, tenantId });
    if (!p) throw new BadRequestException("Product not found.");
    const avail = p.stockByBranch?.get(d.fromBranchId) ?? 0;
    if (avail < d.qty)
      throw new BadRequestException(`Source branch only has ${avail}.`);

    return this.transfers.create({
      tenantId,
      productId: d.productId,
      fromBranchId: d.fromBranchId,
      toBranchId: d.toBranchId,
      qty: d.qty,
      status: "pending",
      requestedBy: me.sub,
    });
  }

  async advance(tenantId: string, me: any, id: string) {
    if (!isValidObjectId(id)) throw new BadRequestException("Bad transfer id.");
    const t = await this.transfers.findOne({ _id: id, tenantId });
    if (!t) throw new NotFoundException("Transfer not found.");
    if (!this.touchesMyBranch(me, t))
      throw new ForbiddenException("Not your branch.");

    if (t.status === "pending") {
      // Atomic deduct at source
      const upd = await this.products.findOneAndUpdate(
        {
          _id: t.productId,
          tenantId,
          [`stockByBranch.${t.fromBranchId}`]: { $gte: t.qty },
        },
        { $inc: { [`stockByBranch.${t.fromBranchId}`]: -t.qty } },
        { new: true },
      );
      if (!upd) throw new BadRequestException("Not enough stock at the source branch.");
      t.status = "in_transit";
      t.dispatchedAt = new Date();
      await t.save();
    } else if (t.status === "in_transit") {
      // Add to destination
      await this.products.updateOne(
        { _id: t.productId, tenantId },
        { $inc: { [`stockByBranch.${t.toBranchId}`]: t.qty } },
      );
      t.status = "received";
      t.receivedAt = new Date();
      await t.save();
    } else {
      throw new BadRequestException("Transfer already received.");
    }
    return t;
  }
}

@Controller("transfers")
@UseGuards(AuthGuard)
export class TransfersController {
  constructor(private s: TransfersService) {}

  @Get()
  list(@Me() me: any) { return this.s.list(me); }

  @Post()
  create(@Me() me: any, @Body() d: CreateTransferDto) {
    return this.s.create(me.tenantId, me, d);
  }

  @Patch(":id/advance")
  advance(@Me() me: any, @Param("id") id: string) {
    return this.s.advance(me.tenantId, me, id);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Transfer.name, schema: TransferSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
  controllers: [TransfersController],
  providers: [TransfersService],
})
export class TransfersModule {}