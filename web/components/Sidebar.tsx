"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ShoppingCart, Receipt, FileText, Boxes, ArrowLeftRight,
  Users, Truck, PackageX, CreditCard, Settings, Hammer,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { access, roleLabel } from "@/lib/access";

const nav = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["POS Terminal", "/pos", ShoppingCart],
  ["Sales", "/sales", Receipt],
  ["Reports", "/reports", FileText],
  ["Inventory", "/inventory", Boxes],
  ["Stock Transfers", "/transfers", ArrowLeftRight],
  ["Contractors & Credit", "/customers", Users],
  ["Deliveries / Gate Pass", "/deliveries", Truck],
  ["Damage & Yard Loss", "/losses", PackageX],
  ["Subscription", "/subscription", CreditCard],
  ["Branches & Staff", "/settings", Settings],
] as const;

export default function Sidebar() {
  const p = usePathname();
  const { user } = useAuth();
  const allowed = user ? access[user.role] : [];
  return <aside className="hidden w-64 shrink-0 flex-col bg-ink text-slate-300 md:flex">
    <div className="flex items-center gap-3 px-5 py-5">
      <span className="grid h-10 w-10 place-items-center rounded-md bg-amber text-ink"><Hammer size={22} /></span>
      <div className="font-display text-xl font-bold leading-none text-white">
        HardwareSoftware<br /><span className="text-amber">POS</span>
      </div>
    </div>
    <nav className="mt-2 flex-1 space-y-1 px-3">
      {nav.filter(([, h]) => allowed.includes(h)).map(([l, h, I]) => {
        const on = p === h;
        return (
          <Link key={h} href={h}
            className={`flex items-center gap-3 rounded-md px-3 py-3 text-[15px] font-medium transition ${on
              ? "bg-steel text-white shadow-[inset_3px_0_0_#f5a30b]"
              : "hover:bg-steel/60"}`}>
            <I size={19} />{l}
          </Link>
        );
      })}
    </nav>
    <div className="m-3 rounded-md bg-steel p-3 text-xs">
      {user?.business}
      <div className="text-sm font-semibold text-white">{user && roleLabel[user.role]}</div>
    </div>
  </aside>;
}