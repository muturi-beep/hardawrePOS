import {
  BadRequestException, Body, ConflictException, Controller, Get,
  Injectable, Module, NotFoundException, Param, Patch, Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model, isValidObjectId } from "mongoose";
import { AuthGuard, Me, Role, Roles } from "./common";
import { AdjustStockDto, CreateProductDto, UpdateProductDto } from "./dto";
import { Branch, BranchSchema, Product, ProductSchema } from "./schemas";

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private products: Model<Product>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
  ) {}

  async list(me: any) {
    const items = await this.products.find({ tenantId: me.tenantId }).sort({ createdAt: 1 }).lean();
    if (me.role !== Role.OwnerManager) {
      const allowed = new Set<string>(me.branchIds || []);
      return items.map((p: any) => {
        const stock: Record<string, number> = {};
        for (const [bid, qty] of Object.entries(p.stockByBranch || {})) {
          if (allowed.has(bid)) stock[bid] = qty as number;
        }
        return { ...p, stockByBranch: stock };
      });
    }
    return items;
  }

  async create(tenantId: string, d: CreateProductDto) {
    const sku = d.sku.trim().toUpperCase();
    if (await this.products.exists({ tenantId, sku }))
      throw new ConflictException("You already have a product with that SKU.");

    const stockByBranch: Record<string, number> = {};
    if (d.branchId && d.initialStock && d.initialStock > 0) {
      const b = await this.branches.findOne({ _id: d.branchId, tenantId });
      if (!b) throw new BadRequestException("Pick a branch from your own business.");
      stockByBranch[d.branchId] = d.initialStock;
    }

    return this.products.create({
      tenantId,
      sku,
      name: d.name.trim(),
      category: d.category.trim(),
      uoms: d.uoms,
      minStock: d.minStock ?? 20,
      stockByBranch,
    });
  }

  async update(tenantId: string, id: string, d: UpdateProductDto) {
    if (!isValidObjectId(id)) throw new BadRequestException("Bad product id.");
    const patch: any = {};
    if (d.name !== undefined) patch.name = d.name.trim();
    if (d.category !== undefined) patch.category = d.category.trim();
    if (d.uoms !== undefined) patch.uoms = d.uoms;
    if (d.minStock !== undefined) patch.minStock = d.minStock;
    if (d.active !== undefined) patch.active = d.active;
    const p = await this.products.findOneAndUpdate({ _id: id, tenantId }, patch, { new: true });
    if (!p) throw new NotFoundException("Product not found.");
    return p;
  }

  async adjustStock(tenantId: string, id: string, branchId: string, value: number) {
    if (!isValidObjectId(id)) throw new BadRequestException("Bad product id.");
    if (!isValidObjectId(branchId)) throw new BadRequestException("Bad branch id.");
    if (!(await this.branches.exists({ _id: branchId, tenantId })))
      throw new BadRequestException("Pick a branch from your own business.");
    const p = await this.products.findOneAndUpdate(
      { _id: id, tenantId },
      { $set: { [`stockByBranch.${branchId}`]: value } },
      { new: true },
    );
    if (!p) throw new NotFoundException("Product not found.");
    return p;
  }
}

@Controller("products")
@UseGuards(AuthGuard)
export class ProductsController {
  constructor(private s: ProductsService) {}

  @Get()
  list(@Me() me: any) { return this.s.list(me); }

  @Roles(Role.OwnerManager)
  @Post()
  create(@Me() me: any, @Body() d: CreateProductDto) {
    return this.s.create(me.tenantId, d);
  }

  @Roles(Role.OwnerManager)
  @Patch(":id")
  update(@Me() me: any, @Param("id") id: string, @Body() d: UpdateProductDto) {
    return this.s.update(me.tenantId, id, d);
  }

  // Owner-only stock adjust: sets the absolute value at one branch (0 = clear)
  @Roles(Role.OwnerManager)
  @Patch(":id/stock")
  adjustStock(@Me() me: any, @Param("id") id: string, @Body() d: AdjustStockDto) {
    return this.s.adjustStock(me.tenantId, id, d.branchId, d.value);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}