import {CanActivate,ExecutionContext,ForbiddenException,Injectable,SetMetadata,UnauthorizedException,createParamDecorator} from "@nestjs/common";
import {Reflector} from "@nestjs/core";
import {JwtService} from "@nestjs/jwt";

export enum Role{OwnerManager="owner_manager",Cashier="cashier",StockManager="stock_manager"}
export type JwtUser={sub:string;tenantId:string;role:Role;branchIds:string[]};

export const Roles=(...r:Role[])=>SetMetadata("roles",r);                       // @Roles(Role.OwnerManager)
export const Me=createParamDecorator((_d,ctx:ExecutionContext)=>ctx.switchToHttp().getRequest().user as JwtUser); // @Me() me

// Guard: 1) must carry a valid token  2) the token's role must be allowed by @Roles(...)
@Injectable() export class AuthGuard implements CanActivate{
  constructor(private jwt:JwtService,private reflector:Reflector){}
  canActivate(ctx:ExecutionContext){
    const req=ctx.switchToHttp().getRequest();
    const h:string=req.headers.authorization??"";
    if(!h.startsWith("Bearer "))throw new UnauthorizedException();
    try{req.user=this.jwt.verify(h.slice(7));}catch{throw new UnauthorizedException();}
    const need=this.reflector.getAllAndOverride<Role[]>("roles",[ctx.getHandler(),ctx.getClass()]);
    if(need?.length&&!need.includes(req.user.role))throw new ForbiddenException("Your role cannot do this.");
    return true;
  }
}
