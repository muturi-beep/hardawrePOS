import {
  BadRequestException, Body, ConflictException, Controller, Get,
  Injectable, Module, NotFoundException, Param, Patch, Post, UseGuards,
} from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model, isValidObjectId } from "mongoose";
import { AuthGuard, JwtUser, Me, Role, Roles } from "./common";
import { AdjustStockDto, CreateProductDto, ImportProductsDto, UpdateProductDto } from "./dto";
import { Branch, BranchSchema, Product, ProductSchema } from "./schemas";

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private products: Model<Product>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
  ) {}

  async list(me: JwtUser) {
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

  async exportAll(tenantId: string) {
    const items = await this.products.find({ tenantId }).lean();
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      products: items.map((p: any) => {
        const raw = p.stockByBranch;
        const stock: Record<string, number> =
          raw instanceof Map
            ? Object.fromEntries(raw)
            : (raw && typeof raw === "object" ? raw : {});
        return {
          sku: p.sku,
          name: p.name,
          category: p.category,
          minStock: p.minStock,
          uoms: p.uoms,
          stockByBranch: stock,
        };
      }),
    };
  }

  async importProducts(tenantId: string, items: any[]) {
    let created = 0;
    let skipped = 0;
    let stockApplied = 0;
    const errors: { sku: string; error: string }[] = [];

    // Build branch lookup once — branch ID → name and name → ID
    const branches = await this.branches.find({ tenantId }).select("_id name").lean();
    const validBranchIds = new Set(branches.map((b: any) => String(b._id)));
    const nameToId = new Map<string, string>();
    branches.forEach((b: any) => nameToId.set(String(b.name), String(b._id)));

    for (const item of items) {
      try {
        if (!item || typeof item !== "object") {
          errors.push({ sku: "?", error: "Not an object" });
          continue;
        }
        const sku = String(item.sku || "").trim().toUpperCase();
        const name = String(item.name || "").trim();
        const category = String(item.category || "").trim();
        if (!sku || !name || !category) {
          errors.push({ sku: sku || "?", error: "Missing sku, name, or category" });
          continue;
        }
        const uoms = Array.isArray(item.uoms)
          ? item.uoms
              .filter((u: any) => u && typeof u.u === "string" && typeof u.price === "number")
              .map((u: any) => ({ u: u.u.trim(), price: u.price }))
          : [];
        if (uoms.length === 0) {
          errors.push({ sku, error: "No valid units of measure" });
          continue;
        }
        const minStock =
          typeof item.minStock === "number" && item.minStock >= 0 ? item.minStock : 20;

        if (await this.products.exists({ tenantId, sku })) {
          skipped++;
          continue;
        }

        // Try to map stockByBranch entries. Accepts either branchId (same tenant) or
        // branch name (if exporting from a different business).
        const stockByBranch: Record<string, number> = {};
        if (item.stockByBranch && typeof item.stockByBranch === "object") {
          for (const [k, v] of Object.entries(item.stockByBranch)) {
            const qty = Number(v);
            if (!Number.isFinite(qty) || qty < 0) continue;
            if (validBranchIds.has(k)) {
              stockByBranch[k] = qty;
            } else if (nameToId.has(k)) {
              stockByBranch[nameToId.get(k)!] = qty;
            }
          }
        }
        if (Object.keys(stockByBranch).length > 0) stockApplied++;

        await this.products.create({
          tenantId,
          sku,
          name,
          category,
          uoms,
          minStock,
          stockByBranch,
        });
        created++;
      } catch (e: any) {
        errors.push({ sku: String(item?.sku || "?"), error: e.message });
      }
    }

    return { created, skipped, stockApplied, errors };
  }
}

@Controller("products")
@UseGuards(AuthGuard)
export class ProductsController {
  constructor(private s: ProductsService) {}

  @Get()
  list(@Me() me: JwtUser) { return this.s.list(me); }

  @Roles(Role.OwnerManager)
  @Post()
  create(@Me() me: JwtUser, @Body() d: CreateProductDto) {
    return this.s.create(me.tenantId, d);
  }

  @Roles(Role.OwnerManager)
  @Patch(":id")
  update(@Me() me: JwtUser, @Param("id") id: string, @Body() d: UpdateProductDto) {
    return this.s.update(me.tenantId, id, d);
  }

  @Roles(Role.OwnerManager)
  @Patch(":id/stock")
  adjustStock(@Me() me: JwtUser, @Param("id") id: string, @Body() d: AdjustStockDto) {
    return this.s.adjustStock(me.tenantId, id, d.branchId, d.value);
  }

  @Roles(Role.OwnerManager)
  @Get("export")
  exportAll(@Me() me: JwtUser) {
    return this.s.exportAll(me.tenantId);
  }

  @Roles(Role.OwnerManager)
  @Post("import")
  importProducts(@Me() me: JwtUser, @Body() d: ImportProductsDto) {
    return this.s.importProducts(me.tenantId, d.products);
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