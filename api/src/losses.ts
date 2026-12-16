import {
  BadRequestException, Body, Controller, Get, Injectable,
  Module, Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { AuthGuard, Me, Role, Roles } from "./common";
import { CreateLossDto } from "./dto";
import {
  Branch, BranchSchema, Product, ProductSchema, StockLoss, StockLossSchema,
} from "./schemas";

@Injectable()
export class LossesService {
  constructor(
    @InjectModel(StockLoss.name) private losses: Model<StockLoss>,
    @InjectModel(Product.name) private products: Model<Product>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
  ) {}

  async list(me: any) {
    const filter: any = { tenantId: me.tenantId };
    if (me.role !== Role.OwnerManager) {
      filter.branchId = { $in: me.branchIds };
    }
    return this.losses.find(filter).sort({ createdAt: -1 }).lean();
  }

  async create(tenantId: string, me: any, d: CreateLossDto) {
    // Branch must belong to tenant
    const b = await this.branches.findOne({ _id: d.branchId, tenantId });
    if (!b) throw new BadRequestException("Pick a branch from your own business.");
    // Staff can only log losses for their own branch
    if (me.role !== Role.OwnerManager && !(me.branchIds || []).includes(d.branchId))
      throw new BadRequestException("You can only log losses for your own branch.");

    // Atomic deduct
    const upd = await this.products.findOneAndUpdate(
      {
        _id: d.productId,
        tenantId,
        [`stockByBranch.${d.branchId}`]: { $gte: d.qty },
      },
      { $inc: { [`stockByBranch.${d.branchId}`]: -d.qty } },
      { new: true },
    );
    if (!upd) throw new BadRequestException("Not enough stock at that branch.");

    return this.losses.create({
      tenantId,
      branchId: d.branchId,
      productId: d.productId,
      qty: d.qty,
      reason: d.reason,
      note: d.note,
      recordedBy: me.sub,
    });
  }
}

@Controller("losses")
@UseGuards(AuthGuard)
@Roles(Role.OwnerManager, Role.StockManager)
export class LossesController {
  constructor(private s: LossesService) {}

  @Get()
  list(@Me() me: any) { return this.s.list(me); }

  @Post()
  create(@Me() me: any, @Body() d: CreateLossDto) {
    return this.s.create(me.tenantId, me, d);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StockLoss.name, schema: StockLossSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
  controllers: [LossesController],
  providers: [LossesService],
})
export class LossesModule {}