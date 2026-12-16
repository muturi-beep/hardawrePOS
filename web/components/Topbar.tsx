"use client";
import {useEffect} from "react";import {useRouter} from "next/navigation";
import {Search,Store,ChevronDown,Lock,LogOut} from "lucide-react";
import {useBranch} from "./BranchProvider";
import {useAuth} from "./AuthProvider";import {roleLabel} from "@/lib/access";
export default function Topbar(){
const {branch,setBranch,branches}=useBranch();const {user,logout}=useAuth();const r=useRouter();
const owner=user?.role==="owner_manager";
const mineId=user?.branchIds[0];
// Staff are locked to their own branch; only the owner/manager can switch.
useEffect(()=>{ if(user&&!owner&&mineId&&branch!==mineId)setBranch(mineId); },[user,owner,mineId,branch,setBranch]);
const mine=branches.find(b=>b._id===mineId);
return <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-5 py-3">
{owner?<label className="relative">
<Store size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-amber-dark"/>
<select aria-label="Switch branch" value={branch} onChange={e=>setBranch(e.target.value)} disabled={branches.length===0}
className="h-11 cursor-pointer appearance-none rounded-md border-2 border-ink bg-white pl-10 pr-10 font-display text-lg font-bold disabled:cursor-default">
{branches.length===0?<option>No branches yet</option>:<><option value="all">All Branches (Consolidated)</option>
{branches.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</>}
</select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"/></label>
:<div className="flex h-11 items-center gap-2 rounded-md border-2 border-ink px-3 font-display text-lg font-bold"><Lock size={16}/>{mine?.name??"No branch assigned"}</div>}
<div className="relative hidden max-w-md flex-1 md:block"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
<input placeholder="Search items, SKU or scan barcode" className="h-11 w-full rounded-md border border-slate-300 pl-10 pr-12"/><span className="kbd absolute right-3 top-1/2 -translate-y-1/2">F2</span></div>
<div className="ml-auto flex items-center gap-3"><span className="hidden text-right text-sm leading-tight sm:block"><b>{user?.name}</b><br/><span className="text-slate-500">{user&&roleLabel[user.role]}</span></span>
<button aria-label="Log out" title="Log out" onClick={()=>{logout();setBranch("all");r.replace("/login");}} className="grid h-10 w-10 place-items-center rounded-full bg-ink text-white hover:bg-steel"><LogOut size={17}/></button></div>
</header>}
