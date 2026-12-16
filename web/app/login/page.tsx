"use client";
import {useState} from "react";import {useRouter} from "next/navigation";import {Hammer,Eye,EyeOff} from "lucide-react";
import {useAuth,type User} from "@/components/AuthProvider";import {home,roleLabel,type Role} from "@/lib/access";
import {api} from "@/lib/api";
const roles:Role[]=["owner_manager","cashier","stock_manager"];
export default function Login(){
const r=useRouter();const {login}=useAuth();
const [show,setShow]=useState(false);
const [role,setRole]=useState<Role>("owner_manager");
const [signup,setSignup]=useState(false);
const [name,setName]=useState("");const [biz,setBiz]=useState("");const [email,setEmail]=useState("");const [password,setPassword]=useState("");
const [err,setErr]=useState("");const [busy,setBusy]=useState(false);
const canSignup=role==="owner_manager"; // staff accounts are created by the owner inside the app
const inp="mt-1 h-12 w-full rounded-md border border-slate-300 px-3";
const submit=async(e:React.FormEvent)=>{e.preventDefault();setErr("");setBusy(true);
  try{
    const res=await api<{token:string;user:User}>(signup?"/auth/register":"/auth/login",
      {method:"POST",body:signup?{name,businessName:biz,email,password}:{email,password,role}});
    login(res.token,res.user);
    r.push(home[res.user.role]);
  }catch(e:any){setErr(e.message==="Failed to fetch"?"Can't reach the server. Is the API running on port 4000?":e.message);}
  setBusy(false);};
return <div className="grid min-h-screen md:grid-cols-2">
<div className="hidden flex-col justify-between bg-ink p-10 text-white md:flex">
<div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-md bg-amber text-ink"><Hammer/></span><span className="font-display text-2xl font-bold">HardwareSoftwarePOS</span></div>
<div><h1 className="font-display text-6xl font-bold leading-[1.05]">One yard.<br/>Many branches.<br/><span className="text-amber">Zero guesswork.</span></h1><p className="mt-4 max-w-md text-slate-400">Cement, iron sheets and pipes counted live across every branch, even when the internet drops.</p></div>
<p className="text-sm text-slate-500">Need help? Call 0792 705 999</p></div>
<div className="grid place-items-center p-6"><form onSubmit={submit} className="w-full max-w-sm space-y-4">
<h2 className="font-display text-4xl font-bold">{signup?"Create account":"Sign in"}</h2>
<div><div className="mb-1 text-sm font-medium">I am a</div><div className="grid grid-cols-3 gap-2">{roles.map(x=>
  <button type="button" key={x} onClick={()=>{setRole(x);if(x!=="owner_manager")setSignup(false);}} className={`rounded-md border-2 px-2 py-2 text-sm font-semibold leading-tight ${role===x?"border-amber bg-amber/15":"border-slate-200"}`}>{roleLabel[x]}</button>)}</div></div>
{signup&&<><label className="block text-sm font-medium">Your name<input required value={name} onChange={e=>setName(e.target.value)} className={inp}/></label>
<label className="block text-sm font-medium">Business name<input required value={biz} onChange={e=>setBiz(e.target.value)} placeholder="e.g. J.Hardware" className={inp}/></label></>}
<label className="block text-sm font-medium">Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className={inp}/></label>
<label className="block text-sm font-medium">Password<span className="relative block"><input type={show?"text":"password"} required minLength={signup?8:1} value={password} onChange={e=>setPassword(e.target.value)} className={inp+" pr-11"}/>
<button type="button" aria-label="Show password" onClick={()=>setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
{signup&&<p className="-mt-2 text-xs text-slate-500">At least 8 characters.</p>}
{err&&<p className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{err}</p>}
<button disabled={busy} className="btn w-full bg-amber text-ink hover:brightness-95 disabled:opacity-60">{busy?"Please wait…":signup?"Create account":"Sign in"}</button>
{canSignup?<p className="text-center text-sm text-slate-500">{signup?"Already have an account?":"New business?"} <button type="button" onClick={()=>{setSignup(!signup);setErr("");}} className="font-semibold text-amber-dark">{signup?"Sign in":"Create account"}</button></p>
:<p className="text-center text-sm text-slate-500">Staff accounts are created by your owner or manager.</p>}
</form></div></div>}
