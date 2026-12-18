import {Body,ConflictException,Controller,Get,Injectable,Post,UnauthorizedException,UseGuards,Module} from "@nestjs/common";
import {InjectModel,MongooseModule} from "@nestjs/mongoose";
import {JwtService} from "@nestjs/jwt";
import {Model} from "mongoose";
import * as bcrypt from "bcryptjs";
import {Branch,BranchSchema,Tenant,TenantSchema,User,UserSchema} from "./schemas";
import {AuthGuard,Me,JwtUser,Role} from "./common";
import {LoginDto,RegisterDto} from "./dto";

@Injectable() export class AuthService{
  constructor(@InjectModel(User.name) private users:Model<User>,@InjectModel(Tenant.name) private tenants:Model<Tenant>,
              @InjectModel(Branch.name) private branches:Model<Branch>,private jwt:JwtService){}

  async register(d:RegisterDto){
    if(await this.users.exists({email:d.email.toLowerCase()}))throw new ConflictException("Email already registered.");
    const now = new Date();
const tenant = await this.tenants.create({
  name: d.businessName,
  code: Math.random().toString(36).slice(2, 8).toUpperCase(),
  subscription: {
    trialEndsAt: new Date(now.getTime() + 30 * 86400000),
    paidThrough: null,
    lastPaymentAt: null,
    lastPaymentAmount: 0,
    lastPaymentNote: "",
  },
});
    const user=await this.users.create({tenantId:tenant._id,name:d.name,email:d.email,passwordHash:await bcrypt.hash(d.password,10),role:Role.OwnerManager});
    return this.sign(user,tenant.name);
  }
  async login(d:LoginDto){
    const user=await this.users.findOne({email:d.email.toLowerCase()});
    // Same vague message for every failure, so attackers can't learn which emails exist.
    const bad=new UnauthorizedException("Wrong email, password or role.");
    if(!user||!user.active||!(await bcrypt.compare(d.password,user.passwordHash))||user.role!==d.role)throw bad;
    const tenant=await this.tenants.findById(user.tenantId);
    return this.sign(user,tenant.name);
  }
  private sign(u:any,business:string){
    const payload:JwtUser={sub:String(u._id),tenantId:String(u.tenantId),role:u.role,branchIds:u.branchIds.map(String)};
    return {token:this.jwt.sign(payload),user:{id:payload.sub,name:u.name,role:u.role,business,branchIds:payload.branchIds}};
  }
}
@Controller("auth") export class AuthController{
  constructor(private s:AuthService){}
  @Post("register") register(@Body() d:RegisterDto){return this.s.register(d);}
  @Post("login") login(@Body() d:LoginDto){return this.s.login(d);}
  @UseGuards(AuthGuard) @Get("me") me(@Me() me:JwtUser){return me;}
}
@Module({imports:[MongooseModule.forFeature([{name:User.name,schema:UserSchema},{name:Tenant.name,schema:TenantSchema},{name:Branch.name,schema:BranchSchema}])],
  controllers:[AuthController],providers:[AuthService]})
export class AuthModule{}
