import {Prop,Schema,SchemaFactory} from "@nestjs/mongoose";
import {Types} from "mongoose";
import {Role} from "./common";

@Schema({ _id: false })
class Subscription {
  @Prop({ required: true })
  trialEndsAt: Date;

  @Prop({ type: Date, default: null })
  paidThrough: Date | null;

  @Prop({ type: Date, default: null })
  lastPaymentAt: Date | null;

  @Prop({ default: 0 })
  lastPaymentAmount: number;

  @Prop({ default: "" })
  lastPaymentNote: string;

  @Prop({ default: false })
  enterpriseApproved: boolean;
}
export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);

@Schema({timestamps:true}) export class Tenant{
  @Prop({required:true}) name:string;
  @Prop({required:true,unique:true}) code:string;
  @Prop({ type: SubscriptionSchema }) subscription?: Subscription; 
}
@Schema({timestamps:true}) export class Branch{
  @Prop({type:Types.ObjectId,required:true,index:true}) tenantId:Types.ObjectId; // tenant isolation
  @Prop({required:true}) name:string;
  @Prop({required:true}) code:string;
  @Prop() location:string;
  @Prop() phone:string;
}
@Schema({timestamps:true}) export class User{
  @Prop({type:Types.ObjectId,required:true,index:true}) tenantId:Types.ObjectId;
  @Prop({required:true}) name:string;
  @Prop({required:true,unique:true,lowercase:true,trim:true}) email:string;
  @Prop({required:true}) passwordHash:string;
  @Prop({required:true,enum:Object.values(Role)}) role:Role;
  @Prop({type:[Types.ObjectId],default:[]}) branchIds:Types.ObjectId[]; // empty for owner = all branches
  @Prop({default:true}) active:boolean;
}



export const TenantSchema=SchemaFactory.createForClass(Tenant);
export const BranchSchema=SchemaFactory.createForClass(Branch);
export const UserSchema=SchemaFactory.createForClass(User);


@Schema({ timestamps: true })
export class Product {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  sku: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  category: string;

  @Prop({ type: [{ u: String, price: Number }], required: true })
  uoms: { u: string; price: number }[];

  @Prop({ default: 20, min: 0 })
  minStock: number;

  @Prop({ type: Map, of: Number, default: {} })
  stockByBranch: Map<string, number>;

  @Prop({ default: true })
  active: boolean;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ tenantId: 1, sku: 1 }, { unique: true });

@Schema({ timestamps: true })
export class Transfer {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  fromBranchId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  toBranchId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  qty: number;

  @Prop({ required: true, enum: ["pending", "in_transit", "received"], default: "pending" })
  status: string;

  @Prop({ type: Types.ObjectId, required: true })
  requestedBy: Types.ObjectId;

  @Prop()
  dispatchedAt?: Date;

  @Prop()
  receivedAt?: Date;
}

export const TransferSchema = SchemaFactory.createForClass(Transfer);

@Schema({ timestamps: true })
export class StockLoss {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  branchId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  productId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  qty: number;

  @Prop({ required: true })
  reason: string;

  @Prop()
  note?: string;

  @Prop({ type: Types.ObjectId, required: true })
  recordedBy: Types.ObjectId;
}

export const StockLossSchema = SchemaFactory.createForClass(StockLoss);

// === Sales ===

@Schema({ _id: false })
class SaleItem {
  @Prop({ type: Types.ObjectId, required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  uom: string;

  @Prop({ required: true, min: 0 })
  unitPrice: number;

  @Prop({ required: true, min: 0 })
  qty: number;

  @Prop({ default: 0, min: 0, max: 100 })
  disc: number;

  @Prop({ required: true, min: 0 })
  lineTotal: number;
}

@Schema({ _id: false })
class SalePayments {
  @Prop({ default: 0, min: 0 }) cash: number;
  @Prop({ default: 0, min: 0 }) mobile: number;
  @Prop({ default: 0, min: 0 }) card: number;
  @Prop({ default: 0, min: 0 }) credit: number;
}

@Schema({ timestamps: true })
export class Sale {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  branchId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  cashierId: Types.ObjectId;

  @Prop({ default: "" })
  cashierName: string;

  @Prop({ type: [SaleItem], required: true })
  items: SaleItem[];

  @Prop({ required: true, min: 0 })
  total: number;

  @Prop({ type: SalePayments, required: true })
  payments: SalePayments;

  @Prop({ required: true, min: 0 })
  paid: number;

  @Prop({ required: true, min: 0 })
  change: number;

  @Prop()
  customerName?: string;

  @Prop({ type: Types.ObjectId })
  customerId?: Types.ObjectId;
}

export const SaleSchema = SchemaFactory.createForClass(Sale);
SaleSchema.index({ tenantId: 1, branchId: 1, createdAt: -1 });

// ===== Customers =====

@Schema({ timestamps: true })
export class Customer {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop()
  contactPerson?: string;

  @Prop()
  phone?: string;

  @Prop()
  email?: string;

  @Prop({ default: 0, min: 0 })
  creditLimit: number;

  @Prop({ default: true })
  active: boolean;
}
export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ tenantId: 1, name: 1 });

@Schema({ timestamps: true })
export class CustomerTransaction {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  customerId: Types.ObjectId;

  @Prop({ required: true, enum: ["charge", "payment"] })
  type: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop()
  ref?: string;

  @Prop()
  note?: string;

  @Prop({ type: Types.ObjectId })
  saleId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  recordedBy: Types.ObjectId;
}
export const CustomerTransactionSchema = SchemaFactory.createForClass(CustomerTransaction);
CustomerTransactionSchema.index({ tenantId: 1, customerId: 1, createdAt: -1 });

// ===== Deliveries =====

@Schema({ _id: false })
class DeliveryItem {
  @Prop({ type: Types.ObjectId, required: true })
  productId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  qty: number;
}

@Schema({ timestamps: true })
export class Delivery {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  branchId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  gatePassNo: string;

  @Prop({ required: true, trim: true })
  customer: string;

  @Prop() destination?: string;
  @Prop() vehicle?: string;
  @Prop() driver?: string;

  @Prop({ type: [DeliveryItem], required: true })
  items: DeliveryItem[];

  @Prop() notes?: string;

  @Prop({ type: Types.ObjectId, required: true })
  recordedBy: Types.ObjectId;
}

export const DeliverySchema = SchemaFactory.createForClass(Delivery);
DeliverySchema.index({ tenantId: 1, branchId: 1, createdAt: -1 });