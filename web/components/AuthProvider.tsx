"use client";
import {createContext,useContext,useEffect,useState} from "react";
import type {Role} from "@/lib/access";
export type User={id:string;name:string;role:Role;business:string;branchIds:string[]};
const Ctx=createContext<{user:User|null;ready:boolean;login:(token:string,u:User)=>void;logout:()=>void}>({user:null,ready:false,login:()=>{},logout:()=>{}});
export const useAuth=()=>useContext(Ctx);
export function AuthProvider({children}:{children:React.ReactNode}){
  const [user,setUser]=useState<User|null>(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{ try{const s=localStorage.getItem("hwpos_user"),t=localStorage.getItem("hwpos_token"); if(s&&t)setUser(JSON.parse(s));}catch{} setReady(true); },[]);
  const login=(token:string,u:User)=>{setUser(u); try{localStorage.setItem("hwpos_user",JSON.stringify(u));localStorage.setItem("hwpos_token",token);}catch{}};
  const logout=()=>{setUser(null); try{localStorage.removeItem("hwpos_user");localStorage.removeItem("hwpos_token");}catch{}};
  return <Ctx.Provider value={{user,ready,login,logout}}>{children}</Ctx.Provider>;
}
