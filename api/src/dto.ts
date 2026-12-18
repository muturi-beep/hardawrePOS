import {
  ArrayMinSize, IsArray, IsBoolean, IsEmail, IsEnum, IsInt, IsMongoId,
  IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { Role } from "./common";

export class RegisterDto { // public sign-up: creates a NEW business (tenant) and its owner
  @IsString() name: string;
  @IsString() businessName: string;
  @IsEmail() email: string;
  @MinLength(8) password: string;
}
export class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
  @IsEnum(Role) role: Role; // the role picked on the login screen must match the account
}
export class CreateStaffDto { // owner creates cashiers / stock managers
  @IsString() name: string;
  @IsEmail() email: string;
  @MinLength(8) password: string;
  @IsEnum(Role) role: Role;
  @IsOptional() @IsString() branchId?: string;
}

export class CreateBranchDto {
  @IsString() name: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() phone?: string;
}
export class UpdateBranchDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() phone?: string;
}
export class UpdateStaffDto {
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() branchId?: string;
}

// ===== Products =====
export class UomDto {
  @IsString() @IsNotEmpty() @MaxLength(20) u: string;
  @IsNumber() @Min(0) price: number;
}
export class CreateProductDto {
  @IsString() @IsNotEmpty() @MaxLength(40) sku: string;
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsString() @IsNotEmpty() @MaxLength(60) category: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => UomDto) uoms: UomDto[];
  @IsOptional() @IsNumber() @Min(0) minStock?: number;
  @IsOptional() @IsMongoId() branchId?: string;
  @IsOptional() @IsNumber() @Min(0) initialStock?: number;
}
export class UpdateProductDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) name?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60) category?: string;
  @IsOptional() @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => UomDto) uoms?: UomDto[];
  @IsOptional() @IsNumber() @Min(0) minStock?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

// ===== Transfers =====
export class CreateTransferDto {
  @IsMongoId() productId: string;
  @IsMongoId() fromBranchId: string;
  @IsMongoId() toBranchId: string;
  @IsNumber() @Min(0.5) qty: number;
}

// ===== Stock losses =====
export class CreateLossDto {
  @IsMongoId() productId: string;
  @IsMongoId() branchId: string;
  @IsNumber() @Min(0.5) qty: number;
  @IsString() @IsNotEmpty() @MaxLength(200) reason: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class AdjustStockDto {
  @IsMongoId() branchId: string;
  @IsNumber() @Min(0) value: number;
}

// ===== Sales =====
export class SaleItemDto {
  @IsMongoId() productId: string;
  @IsInt() @Min(0) uomIndex: number;
  @IsNumber() @Min(0.001) qty: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) disc?: number;
}

export class SalePaymentsDto {
  @IsOptional() @IsNumber() @Min(0) cash?: number;
  @IsOptional() @IsNumber() @Min(0) mobile?: number;
  @IsOptional() @IsNumber() @Min(0) card?: number;
  @IsOptional() @IsNumber() @Min(0) credit?: number;
}

export class CreateSaleDto {
  @IsMongoId() branchId: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SaleItemDto) items: SaleItemDto[];
  @ValidateNested() @Type(() => SalePaymentsDto) payments: SalePaymentsDto;
  @IsOptional() @IsString() @MaxLength(120) customerName?: string;
  @IsOptional() @IsMongoId() customerId?: string;
}

// ===== Customers =====
export class CreateCustomerDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;
  @IsOptional() @IsString() @MaxLength(120) contactPerson?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsNumber() @Min(0) creditLimit?: number;
}

export class UpdateCustomerDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(120) contactPerson?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsNumber() @Min(0) creditLimit?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class CreateCustomerPaymentDto {
  @IsNumber() @Min(0.01) amount: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

// ===== Deliveries =====
export class DeliveryItemDto {
  @IsMongoId() productId: string;
  @IsNumber() @Min(0.5) qty: number;
}

export class CreateDeliveryDto {
  @IsMongoId() branchId: string;
  @IsString() @IsNotEmpty() @MaxLength(60) gatePassNo: string;
  @IsString() @IsNotEmpty() @MaxLength(200) customer: string;
  @IsOptional() @IsString() @MaxLength(200) destination?: string;
  @IsOptional() @IsString() @MaxLength(60) vehicle?: string;
  @IsOptional() @IsString() @MaxLength(120) driver?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => DeliveryItemDto) items: DeliveryItemDto[];
}

// ===== Subscription =====
export class ConfirmPaymentDto {
  @IsNumber() @Min(1) amount: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

// ===== Product import =====
export class ImportProductsDto {
  @IsArray() @ArrayMinSize(1) products: any[];
}