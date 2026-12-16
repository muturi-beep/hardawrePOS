import {BadRequestException,Body,ConflictException,Controller,Get,Injectable,Module,NotFoundException,Param,Patch,Post,UseGuards} from "@nestjs/common";
import {InjectModel,MongooseModule} from "@nestjs/mongoose";
import {isValidObjectId,Model} from "mongoose";
import {Branch,BranchSchema} from "./schemas";
import {AuthGuard,JwtUser,Me,Role,Roles} from "./common";
import {CreateBranchDto,UpdateBranchDto} from "./dto";

@Injectable() export class BranchesService{
  constructor(@InjectModel(Branch.name) private branches:Model<Branch>){}
  list(me:JwtUser){
    const q:any={tenantId:me.tenantId};
    if(me.role!==Role.OwnerManager)q._id={$in:me.branchIds}; // staff only ever see their own branch
    return this.branches.find(q).sort({createdAt:1});
  }
  async create(tenantId:string,d:CreateBranchDto){
    if(await this.branches.exists({tenantId,name:d.name}))throw new ConflictException("You already have a branch with that name.");
    return this.branches.create({tenantId,name:d.name,code:d.code||d.name.slice(0,3).toUpperCase(),location:d.location,phone:d.phone});
  }
  async update(tenantId:string,id:string,d:UpdateBranchDto){
    if(!isValidObjectId(id))throw new BadRequestException("Bad branch id.");
    const b=await this.branches.findOneAndUpdate({_id:id,tenantId},d,{new:true}); // tenantId in the filter = can't touch another business
    if(!b)throw new NotFoundException("Branch not found.");
    return b;
  }
}
@UseGuards(AuthGuard) @Controller("branches") export class BranchesController{
  constructor(private s:BranchesService){}
  @Get() list(@Me() me:JwtUser){return this.s.list(me);}
  @Roles(Role.OwnerManager) @Post() create(@Me() me:JwtUser,@Body() d:CreateBranchDto){return this.s.create(me.tenantId,d);}
  @Roles(Role.OwnerManager) @Patch(":id") update(@Me() me:JwtUser,@Param("id") id:string,@Body() d:UpdateBranchDto){return this.s.update(me.tenantId,id,d);}
}
@Module({imports:[MongooseModule.forFeature([{name:Branch.name,schema:BranchSchema}])],controllers:[BranchesController],providers:[BranchesService]})
export class BranchesModule{}
