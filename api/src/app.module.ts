import {Module} from "@nestjs/common";
import {ConfigModule,ConfigService} from "@nestjs/config";
import {MongooseModule} from "@nestjs/mongoose";
import {JwtModule} from "@nestjs/jwt";
import {AuthModule} from "./auth";
import {UsersModule} from "./users";
import {BranchesModule} from "./branches";
import { ProductsModule } from "./products";
import { TransfersModule } from "./transfers";
import { LossesModule } from "./losses";
import { SalesModule } from "./sales";
import { CustomersModule } from "./customers";
import { ReportsModule } from "./reports";
import { DeliveriesModule } from "./deliveries";

@Module({imports:[
  ConfigModule.forRoot({isGlobal:true}),
  MongooseModule.forRootAsync({inject:[ConfigService],useFactory:(c:ConfigService)=>({uri:c.get("MONGODB_URI")})}),
  JwtModule.registerAsync({global:true,inject:[ConfigService],useFactory:(c:ConfigService)=>({secret:c.get("JWT_SECRET"),signOptions:{expiresIn:"8h"}})}),
  AuthModule,UsersModule,BranchesModule,ProductsModule,TransfersModule,LossesModule,SalesModule,CustomersModule,ReportsModule,DeliveriesModule]})
export class AppModule{}
