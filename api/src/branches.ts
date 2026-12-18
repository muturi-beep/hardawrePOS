import {BadRequestException,Body,ConflictException,Controller,Delete,Get,Injectable,Module,NotFoundException,Param,Patch,Post,UseGuards} from "@nestjs/common";
import {InjectModel,MongooseModule} from "@nestjs/mongoose";
import {isValidObjectId,Model} from "mongoose";
import {Branch,BranchSchema,Product,ProductSchema,Transfer,TransferSchema,User,UserSchema} from "./schemas";
import {AuthGuard,JwtUser,Me,Role,Roles} from "./common";
import {CreateBranchDto,UpdateBranchDto} from "./dto";
import {SubscriptionModule,SubscriptionService} from "./subscription";

@Injectable() export class BranchesService{
  constructor(
    @InjectModel(Branch.name) private branches:Model<Branch>,
    @InjectModel(Product.name) private products:Model<Product>,
    @InjectModel(User.name) private users:Model<User>,
    @InjectModel(Transfer.name) private transfers:Model<Transfer>,
    private subscription:SubscriptionService,
  ){}
  list(me:JwtUser){
    const q:any={tenantId:me.tenantId};
    if(me.role!==Role.OwnerManager)q._id={$in:me.branchIds};
    return this.branches.find(q).sort({createdAt:1});
  }
  async create(tenantId:string,d:CreateBranchDto){
    // Enterprise gate: block adding an 11th branch unless enterpriseApproved
    const gate=await this.subscription.canAddBranch(tenantId);
    if(!gate.allowed)throw new BadRequestException(gate.message);
    if(await this.branches.exists({tenantId,name:d.name}))
      throw new ConflictException("You already have a branch with that name.");
    return this.branches.create({
      tenantId,
      name:d.name,
      code:d.code||d.name.slice(0,3).toUpperCase(),
      location:d.location,
      phone:d.phone,
    });
  }
  async update(tenantId:string,id:string,d:UpdateBranchDto){
    if(!isValidObjectId(id))throw new BadRequestException("Bad branch id.");
    const b=await this.branches.findOneAndUpdate({_id:id,tenantId},d,{new:true});
    if(!b)throw new NotFoundException("Branch not found.");
    return b;
  }
  async remove(tenantId:string,id:string){
    if(!isValidObjectId(id))throw new BadRequestException("Bad branch id.");
    const branch=await this.branches.findOne({_id:id,tenantId});
    if(!branch)throw new NotFoundException("Branch not found.");

    // Block if any product still has stock at this branch
    const hasStock=await this.products.exists({
      tenantId,
      [`stockByBranch.${id}`]:{$gt:0},
    });
    if(hasStock)throw new BadRequestException(
      "This branch still has stock. Set stock to 0 in Inventory (pencil icon), or transfer it to another branch first.",
    );

    // Block if any staff member is assigned
    const hasStaff=await this.users.exists({tenantId,branchIds:id});
    if(hasStaff)throw new BadRequestException(
      "Staff are still assigned to this branch. Reassign or deactivate them first (open the branch and click Edit on each staff member).",
    );

    // Block if there are pending or in-transit transfers involving this branch
    const hasOpenTransfers=await this.transfers.exists({
      tenantId,
      status:{$in:["pending","in_transit"]},
      $or:[{fromBranchId:id},{toBranchId:id}],
    });
    if(hasOpenTransfers)throw new BadRequestException(
      "There are open transfers involving this branch. Complete or finish them first in Stock Transfers.",
    );

    await this.branches.deleteOne({_id:id,tenantId});

    // Clean up any stray stockByBranch entries (defensive — should be 0 already)
    await this.products.updateMany(
      {tenantId,[`stockByBranch.${id}`]:{$exists:true}},
      {$unset:{[`stockByBranch.${id}`]:""}},
    );

    // Subscription tier auto-recalculates via tierForBranchCount on next read — no sync needed
    return {deleted:true,_id:id};
  }
}

@UseGuards(AuthGuard)
@Controller("branches") export class BranchesController{
  constructor(private s:BranchesService){}
  @Get() list(@Me() me:JwtUser){return this.s.list(me);}
  @Roles(Role.OwnerManager) @Post() create(@Me() me:JwtUser,@Body() d:CreateBranchDto){return this.s.create(me.tenantId,d);}
  @Roles(Role.OwnerManager) @Patch(":id") update(@Me() me:JwtUser,@Param("id") id:string,@Body() d:UpdateBranchDto){return this.s.update(me.tenantId,id,d);}
  @Roles(Role.OwnerManager) @Delete(":id") remove(@Me() me:JwtUser,@Param("id") id:string){return this.s.remove(me.tenantId,id);}
}

@Module({
  imports:[
    MongooseModule.forFeature([
      {name:Branch.name,schema:BranchSchema},
      {name:Product.name,schema:ProductSchema},
      {name:User.name,schema:UserSchema},
      {name:Transfer.name,schema:TransferSchema},
    ]),
    SubscriptionModule,
  ],
  controllers:[BranchesController],
  providers:[BranchesService],
})
export class BranchesModule{}