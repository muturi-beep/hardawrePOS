import { BadRequestException, Controller, Get, Injectable, Module, Query, UseGuards } from "@nestjs/common";
import { InjectModel, MongooseModule } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { AuthGuard, JwtUser, Me, Role } from "./common";
import { Branch, BranchSchema, Product, ProductSchema, Sale, SaleSchema } from "./schemas";

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Sale.name) private sales: Model<Sale>,
    @InjectModel(Branch.name) private branches: Model<Branch>,
    @InjectModel(Product.name) private products: Model<Product>,
  ) {}

  async summary(tenantId: string, me: JwtUser, from?: string, to?: string, branchId?: string) {
    const match: any = { tenantId };
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    }
    if (branchId) {
      const b = await this.branches.findOne({ _id: branchId, tenantId });
      if (!b) throw new BadRequestException("Unknown branch.");
      match.branchId = branchId;
    }
    if (me.role !== Role.OwnerManager) {
      if (!match.branchId) match.branchId = { $in: me.branchIds };
      else if (!me.branchIds.includes(match.branchId))
        throw new BadRequestException("Not your branch.");
    }

    const [
      totals,
      byDayRaw,
      byBranchRaw,
      byCategoryRaw,
      topProductsRaw,
      byPaymentRaw,
      byCashierRaw,
    ] = await Promise.all([
      // Totals + items sold (via $reduce over items array)
      this.sales.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$total" },
            salesCount: { $sum: 1 },
            itemsSold: {
              $sum: {
                $reduce: {
                  input: { $ifNull: ["$items", []] },
                  initialValue: 0,
                  in: { $add: ["$$value", { $ifNull: ["$$this.qty", 0] }] },
                },
              },
            },
          },
        },
      ]).exec(),

      // By day (Nairobi timezone)
      this.sales.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Africa/Nairobi",
              },
            },
            revenue: { $sum: "$total" },
            salesCount: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]).exec(),

      // By branch
      this.sales.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$branchId",
            revenue: { $sum: "$total" },
            salesCount: { $sum: 1 },
          },
        },
        { $sort: { revenue: -1 } },
      ]).exec(),

      // By category (lookup through products collection)
      this.sales.aggregate([
        { $match: match },
        { $unwind: "$items" },
        {
          $lookup: {
            from: "products",
            localField: "items.productId",
            foreignField: "_id",
            as: "prod",
          },
        },
        { $unwind: { path: "$prod", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ["$prod.category", "Uncategorized"] },
            revenue: { $sum: "$items.lineTotal" },
            qty: { $sum: "$items.qty" },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 12 },
      ]).exec(),

      // Top products
      this.sales.aggregate([
        { $match: match },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            sku: { $first: "$items.sku" },
            name: { $first: "$items.name" },
            revenue: { $sum: "$items.lineTotal" },
            qty: { $sum: "$items.qty" },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
      ]).exec(),

      // Payment mix (tendered amounts + change)
      this.sales.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            cash: { $sum: { $ifNull: ["$payments.cash", 0] } },
            mobile: { $sum: { $ifNull: ["$payments.mobile", 0] } },
            card: { $sum: { $ifNull: ["$payments.card", 0] } },
            credit: { $sum: { $ifNull: ["$payments.credit", 0] } },
            change: { $sum: { $ifNull: ["$change", 0] } },
          },
        },
      ]).exec(),

      // By cashier
      this.sales.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$cashierId",
            cashierName: { $first: "$cashierName" },
            revenue: { $sum: "$total" },
            salesCount: { $sum: 1 },
          },
        },
        { $sort: { revenue: -1 } },
      ]).exec(),
    ]);

    // Join branch names
    const branchIds = byBranchRaw.map((b: any) => b._id);
    const branchesData = branchIds.length > 0
      ? await this.branches.find({ _id: { $in: branchIds } }).lean()
      : [];
    const branchNameMap = new Map<string, string>(
      branchesData.map((b: any) => [String(b._id), b.name]),
    );

    const t = totals[0] ?? { revenue: 0, salesCount: 0, itemsSold: 0 };
    const p = byPaymentRaw[0] ?? { cash: 0, mobile: 0, card: 0, credit: 0, change: 0 };

    return {
      totalRevenue: Number((t.revenue ?? 0).toFixed(2)),
      totalSalesCount: t.salesCount ?? 0,
      avgSale: t.salesCount ? Number((t.revenue / t.salesCount).toFixed(2)) : 0,
      totalItemsSold: t.itemsSold ?? 0,
      byDay: byDayRaw.map((d: any) => ({
        date: d._id,
        revenue: Number(d.revenue.toFixed(2)),
        salesCount: d.salesCount,
      })),
      byBranch: byBranchRaw.map((b: any) => ({
        branchId: String(b._id),
        branchName: branchNameMap.get(String(b._id)) ?? "—",
        revenue: Number(b.revenue.toFixed(2)),
        salesCount: b.salesCount,
      })),
      byCategory: byCategoryRaw.map((c: any) => ({
        category: c._id || "Uncategorized",
        revenue: Number(c.revenue.toFixed(2)),
        qty: c.qty,
      })),
      topProducts: topProductsRaw.map((tp: any) => ({
        productId: String(tp._id),
        sku: tp.sku,
        name: tp.name,
        revenue: Number(tp.revenue.toFixed(2)),
        qty: tp.qty,
      })),
      byPayment: {
        // cash is net of change given out
        cash: Number((p.cash - p.change).toFixed(2)),
        mobile: Number(p.mobile.toFixed(2)),
        card: Number(p.card.toFixed(2)),
        credit: Number(p.credit.toFixed(2)),
      },
      byCashier: byCashierRaw.map((c: any) => ({
        cashierId: String(c._id),
        cashierName: c.cashierName || "Cashier",
        revenue: Number(c.revenue.toFixed(2)),
        salesCount: c.salesCount,
      })),
      range: { from: from ?? null, to: to ?? null },
    };
  }
}

@Controller("reports")
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(private s: ReportsService) {}

  @Get("summary")
  summary(
    @Me() me: JwtUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("branchId") branchId?: string,
  ) {
    return this.s.summary(me.tenantId, me, from, to, branchId);
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Sale.name, schema: SaleSchema },
      { name: Branch.name, schema: BranchSchema },
      { name: Product.name, schema: ProductSchema },
    ]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}