import {
  BadRequestException, Body, Controller, Get, Injectable, Module,
  Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { AuthGuard, JwtUser, Me, Role, Roles } from "./common";
import { CreateDeliveryDto } from "./dto";
import {
  Branch, BranchSchema, Delivery, DeliverySchema,
  Product, ProductSchema,
} from "./schemas";

@Injectable()
export class DeliveriesService {
  constructor(
    @InjectModel(Delivery.name) private deliveries: Model<Delivery>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
    @InjectModel(Product.name) private products: Model<Product>,
  ) {}

  async list(me: JwtUser) {
    const filter: any = { tenantId: me.tenantId };
    if (me.role !== Role.OwnerManager) {
      filter.branchId = { $in: me.branchIds };
    }
    return this.deliveries.find(filter).sort({ createdAt: -1 }).lean();
  }

  async create(tenantId: string, me: JwtUser, d: CreateDeliveryDto) {
    // Branch validation
    const b = await this.branches.findOne({ _id: d.branchId, tenantId });
    if (!b) throw new BadRequestException("Pick a branch from your own business.");
    if (me.role !== Role.OwnerManager && !(me.branchIds || []).includes(d.branchId))
      throw new BadRequestException("You can only log deliveries for your own branch.");

    // Product validation — unique IDs so a duplicate line doesn't break the count
    const uniqueIds = [...new Set(d.items.map((i) => i.productId))];
    const found = await this.products.countDocuments({
      _id: { $in: uniqueIds },
      tenantId,
    });
    if (found !== uniqueIds.length)
      throw new BadRequestException("Some items refer to unknown products.");

    return this.deliveries.create({
      tenantId,
      branchId: d.branchId,
      gatePassNo: d.gatePassNo.trim(),
      customer: d.customer.trim(),
      destination: d.destination?.trim() || undefined,
      vehicle: d.vehicle?.trim() || undefined,
      driver: d.driver?.trim() || undefined,
      notes: d.notes?.trim() || undefined,
      items: d.items.map((it) => ({ productId: it.productId, qty: it.qty })),
      recordedBy: me.sub,
    });
  }
}

@Controller("deliveries")
@UseGuards(AuthGuard)
@Roles(Role.OwnerManager, Role.StockManager)
export class DeliveriesController {
  constructor(private s: DeliveriesService) {}

  @Get()
  list(@Me() me: JwtUser) { return this.s.list(me); }

  @Post()
  create(@Me() me: JwtUser, @Body() d: CreateDeliveryDto) {
    return this.s.create(me.tenantId, me, d);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Delivery.name, schema: DeliverySchema },
      { name: Branch.name, schema: BranchSchema },
      { name: Product.name, schema: ProductSchema },
    ]),
  ],
  controllers: [DeliveriesController],
  providers: [DeliveriesService],
})
export class DeliveriesModule {}