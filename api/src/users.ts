import {BadRequestException,Body,ConflictException,Controller,Get,Injectable,Module,NotFoundException,Param,Patch,Post,UseGuards} from "@nestjs/common";
import {InjectModel,MongooseModule} from "@nestjs/mongoose";
import {isValidObjectId,Model} from "mongoose";
import * as bcrypt from "bcryptjs";
import {Branch,BranchSchema,User,UserSchema} from "./schemas";
import {AuthGuard,JwtUser,Me,Role,Roles} from "./common";
import {CreateStaffDto,UpdateStaffDto} from "./dto";

@Injectable() export class UsersService{
  constructor(@InjectModel(User.name) private users:Model<User>,@InjectModel(Branch.name) private branches:Model<Branch>){}
  // tenantId always comes from the TOKEN, never from the request body: that is tenant isolation.
  list(tenantId:string){return this.users.find({tenantId}).select("-passwordHash").sort({createdAt:1});}
  private async checkBranch(tenantId:string,branchId?:string){
    if(!branchId||!isValidObjectId(branchId)||!(await this.branches.exists({_id:branchId,tenantId})))throw new BadRequestException("Pick one of your own branches.");
  }
  async create(tenantId:string,d:CreateStaffDto){
    if(await this.users.exists({email:d.email.toLowerCase()}))throw new ConflictException("Email already registered.");
    if(d.role!==Role.OwnerManager)await this.checkBranch(tenantId,d.branchId);
    const u=await this.users.create({tenantId,name:d.name,email:d.email,passwordHash:await bcrypt.hash(d.password,10),role:d.role,branchIds:d.role===Role.OwnerManager?[]:[d.branchId]});
    return {_id:u._id,name:u.name,email:u.email,role:u.role,branchIds:u.branchIds,active:u.active};
  }
  async update(tenantId:string,meId:string,id:string,d:UpdateStaffDto){
    if(!isValidObjectId(id))throw new BadRequestException("Bad user id.");
    const existing=await this.users.findOne({_id:id,tenantId});
    if(!existing)throw new NotFoundException("User not found.");

    // Self-protection: don't let an owner deactivate or demote themselves.
    if(id===meId&&d.active===false)throw new BadRequestException("You can't deactivate yourself.");
    if(id===meId&&d.role&&d.role!==existing.role)throw new BadRequestException("You can't change your own role.");

    const patch:any={};
    if(d.active!==undefined)patch.active=d.active;

    if(d.name!==undefined){
      const n=d.name.trim();
      if(!n)throw new BadRequestException("Name cannot be empty.");
      patch.name=n;
    }

    if(d.email!==undefined){
      const email=d.email.toLowerCase().trim();
      if(!email)throw new BadRequestException("Email cannot be empty.");
      if(email!==existing.email){
        if(await this.users.exists({email,_id:{$ne:id}}))throw new ConflictException("Email already registered.");
        patch.email=email;
      }
    }

    // Branch rules depend on the FINAL role:
    //   - owner_manager: no branch assignment (branchIds = [])
    //   - cashier / stock_manager: exactly one branch
    const nextRole=(d.role??existing.role) as Role;
    if(d.role!==undefined)patch.role=d.role;

    if(nextRole===Role.OwnerManager){
      if(d.role!==undefined||d.branchId!==undefined)patch.branchIds=[];
    }else{
      const branchId=d.branchId||existing.branchIds?.[0]?.toString();
      if(!branchId)throw new BadRequestException("Pick a branch for this role.");
      if(d.role!==undefined||d.branchId!==undefined){
        await this.checkBranch(tenantId,branchId);
        patch.branchIds=[branchId];
      }
    }

    const u=await this.users.findOneAndUpdate({_id:id,tenantId},patch,{new:true}).select("-passwordHash");
    if(!u)throw new NotFoundException("User not found.");
    return u;
  }
}
@UseGuards(AuthGuard) @Roles(Role.OwnerManager) // only owner/manager may use this whole controller
@Controller("users") export class UsersController{
  constructor(private s:UsersService){}
  @Get() list(@Me() me:JwtUser){return this.s.list(me.tenantId);}
  @Post() create(@Me() me:JwtUser,@Body() d:CreateStaffDto){return this.s.create(me.tenantId,d);}
  @Patch(":id") update(@Me() me:JwtUser,@Param("id") id:string,@Body() d:UpdateStaffDto){return this.s.update(me.tenantId,me.sub,id,d);}
}
@Module({imports:[MongooseModule.forFeature([{name:User.name,schema:UserSchema},{name:Branch.name,schema:BranchSchema}])],
  controllers:[UsersController],providers:[UsersService]})
export class UsersModule{}