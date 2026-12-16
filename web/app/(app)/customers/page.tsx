"use client";
import {useState} from "react";
import {kes} from "@/lib/mock";
type Tx={date:string;ref:string;desc:string;amount:number}; // +ve = purchase on credit, -ve = payment
type C={id:number;name:string;phone:string;limit:number;tx:Tx[]};
const seed:C[]=[
 {id:1,name:"Kamau Builders Ltd",phone:"0712 345 678",limit:500000,tx:[{date:"02 Dec",ref:"INV-2041",desc:"Cement 100 bags, iron sheets 60",amount:210000},{date:"09 Dec",ref:"PAY-118",desc:"Partial payment",amount:-80000},{date:"13 Dec",ref:"INV-2107",desc:"Pipes and fittings",amount:96500}]},
 {id:2,name:"Apex Roofing",phone:"0722 910 004",limit:300000,tx:[{date:"05 Dec",ref:"INV-2066",desc:"Iron sheets 120",amount:138000}]},
 {id:3,name:"Mwangi & Sons Plumbing",phone:"0733 556 201",limit:150000,tx:[{date:"11 Dec",ref:"INV-2091",desc:"PVC pipes 6m x 80",amount:49600},{date:"14 Dec",ref:"INV-2120",desc:"Fittings and paint",amount:98000}]},
];
const bal=(c:C)=>c.tx.reduce((s,t)=>s+t.amount,0);
export default function Customers(){
  const [list,setList]=useState(seed);
  const [sel,setSel]=useState(1);
  const [amt,setAmt]=useState(0);
  const c=list.find(x=>x.id===sel)!;
  const pay=()=>{ if(amt<=0)return;
    setList(l=>l.map(x=>x.id===sel?{...x,tx:[...x.tx,{date:"15 Dec",ref:`PAY-${200+x.tx.length}`,desc:"Payment received",amount:-Math.min(amt,bal(x))}]}:x)); setAmt(0); };
  return <div className="mx-auto max-w-6xl space-y-5">
    <div><h1 className="font-display text-4xl font-bold">Contractors & credit</h1><p className="text-slate-500">Trade accounts, balances and statements.</p></div>
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-3 lg:col-span-2">{list.map(x=>{const b=bal(x),u=b/x.limit*100;return(
        <button key={x.id} onClick={()=>setSel(x.id)} className={`w-full rounded-lg border-2 bg-white p-4 text-left ${sel===x.id?"border-amber":"border-transparent"}`}>
          <div className="flex justify-between"><b>{x.name}</b><span className={`font-display text-xl font-bold ${u>80?"text-red-600":""}`}>{kes(b)}</span></div>
          <div className="text-sm text-slate-500">Limit {kes(x.limit)}</div>
          <div className="mt-2 h-2 rounded bg-slate-100"><div className={`h-2 rounded ${u>80?"bg-red-500":u>50?"bg-amber":"bg-emerald"}`} style={{width:`${Math.min(u,100)}%`}}/></div></button>)})}</div>
      <section className="rounded-lg bg-white p-5 lg:col-span-3">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-2xl font-bold">Statement: {c.name}</h2><p className="text-sm text-slate-500">{c.phone} · available credit {kes(c.limit-bal(c))}</p></div>
          <button onClick={()=>window.print()} className="btn no-print bg-slate-100">Print statement</button></div>
        <table className="mt-3 w-full text-left text-sm"><thead className="text-slate-500"><tr><th className="py-2">Date</th><th>Ref</th><th>Details</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{c.tx.map(t=><tr key={t.ref} className="border-t border-slate-100"><td className="py-2">{t.date}</td><td>{t.ref}</td><td>{t.desc}</td>
            <td className={`text-right font-semibold ${t.amount<0?"text-emerald-dark":""}`}>{kes(t.amount)}</td></tr>)}</tbody></table>
        <div className="mt-3 flex justify-between border-t-2 border-ink pt-3 font-display text-2xl font-bold"><span>Balance due</span><span>{kes(bal(c))}</span></div>
        <div className="no-print mt-4 flex gap-2"><input type="number" min="0" value={amt||""} placeholder="Payment amount" onChange={e=>setAmt(+e.target.value)} className="h-11 flex-1 rounded-md border border-slate-300 px-3"/>
          <button onClick={pay} className="btn bg-emerald text-white hover:bg-emerald-dark">Record payment</button></div>
      </section></div></div>}
