"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Circle, AlertTriangle, Receipt } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import { useBranch } from "@/components/BranchProvider";
import { useProducts } from "@/components/ProductsProvider";
import { kes } from "@/lib/mock";

type Staff = { _id: string; name: string; email: string; role: string; branchIds: string[]; active: boolean };
type Sale = {
  _id: string;
  branchId: string;
  cashierName: string;
  total: number;
  items: { name: string; qty: number; uom: string }[];
  createdAt: string;
};

export default function Dashboard() {
  const { user } = useAuth();
  const { branch, branches, loaded } = useBranch();
  const { products } = useProducts();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [salesSummary, setSalesSummary] = useState({ revenue: 0, salesCount: 0 });
  const [recentSales, setRecentSales] = useState<Sale[]>([]);

  useEffect(() => {
    if (user?.role !== "owner_manager") return;
    api<Staff[]>("/users").then(setStaff).catch(() => {});
  }, [user?.role]);

  useEffect(() => {
    if (!user) return;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    const qs = new URLSearchParams({ from: start.toISOString(), to: end.toISOString() });
    if (branch !== "all") qs.set("branchId", branch);
    api<{ revenue: number; salesCount: number }>(`/sales/summary?${qs}`)
      .then((s) => setSalesSummary({ revenue: s.revenue, salesCount: s.salesCount }))
      .catch(() => setSalesSummary({ revenue: 0, salesCount: 0 }));
  }, [branch, user]);

  useEffect(() => {
    if (!user) return;
    const qs = new URLSearchParams();
    if (branch !== "all") qs.set("branchId", branch);
    api<Sale[]>(`/sales?${qs}`)
      .then((s) => setRecentSales((Array.isArray(s) ? s : []).slice(0, 5)))
      .catch(() => setRecentSales([]));
  }, [branch, user]);

  const label = branch === "all"
    ? "All branches"
    : branches.find((b) => b._id === branch)?.name ?? "";

  const staffAll = staff.filter((s) => s.role !== "owner_manager");
  const staffInScope = branch === "all"
    ? staffAll.length
    : staffAll.filter((s) => s.branchIds.includes(branch)).length;

  const stockUnits = products.reduce((sum, p) => {
    if (branch === "all") {
      return sum + Object.values(p.stockByBranch).reduce((s, n) => s + n, 0);
    }
    return sum + (p.stockByBranch[branch] ?? 0);
  }, 0);

  type LowItem = { productName: string; sku: string; branchName: string; qty: number; minStock: number };
  const lowStock: LowItem[] = [];
  const branchesToCheck = branch === "all" ? branches : branches.filter((b) => b._id === branch);
  for (const b of branchesToCheck) {
    for (const p of products) {
      const qty = p.stockByBranch[b._id] ?? 0;
      if (qty <= p.minStock) {
        lowStock.push({ productName: p.name, sku: p.sku, branchName: b.name, qty, minStock: p.minStock });
      }
    }
  }
  lowStock.sort((a, b) => a.qty - b.qty);

  const steps: [string, boolean, string | null][] = [
    ["Create your account", true, null],
    ["Add your branches", branches.length > 0, "/settings"],
    ["Add cashiers and stock managers", staffAll.length > 0, "/settings"],
    ["Add products and set initial stock", products.length > 0, "/settings"],
  ];
  const hasPending = steps.some(([, done]) => !done);

  const scopeHint = branch === "all" ? "across all branches" : `in ${label || "—"}`;

  const cards: [string, string, string?][] = [
    ["Revenue today", kes(salesSummary.revenue), scopeHint],
    ["Sales today", String(salesSummary.salesCount), scopeHint],
    ["Stock units", String(stockUnits), scopeHint],
    ["Staff accounts", String(staffInScope), scopeHint],
  ];

  const branchName = (id: string) => branches.find((b) => b._id === id)?.name ?? "—";
  const itemsSummary = (s: Sale) => {
    if (s.items.length <= 2) return s.items.map((it) => `${it.qty}× ${it.name}`).join(", ");
    return s.items.slice(0, 2).map((it) => `${it.qty}× ${it.name}`).join(", ") + ` +${s.items.length - 2} more`;
  };

  return <div className="mx-auto max-w-6xl space-y-6">
    <div>
      <h1 className="font-display text-4xl font-bold">Welcome, {user?.name}</h1>
      <p className="text-slate-500">{user?.business} · {label || "No branches yet"}</p>
    </div>

    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(([l, v, sub]) => (
        <div key={l} className="rounded-lg bg-white p-5">
          <div className="text-sm text-slate-500">{l}</div>
          <div className="font-display text-4xl font-bold">{v}</div>
          {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
        </div>
      ))}
    </div>

    {loaded && hasPending && (
      <section className="rounded-lg bg-ink p-6 text-white">
        <h2 className="font-display text-2xl font-bold text-amber">Set up your business</h2>
        <ul className="mt-3 space-y-2">
          {steps.map(([t, done, href]) => (
            <li key={t} className="flex items-center gap-3">
              {done ? <Check size={20} className="text-emerald" /> : <Circle size={20} className="text-slate-500" />}
              <span className={done ? "text-slate-400 line-through" : ""}>{t}</span>
              {!done && href && <Link href={href} className="btn ml-auto bg-amber py-1.5 text-sm text-ink">Open</Link>}
            </li>
          ))}
        </ul>
      </section>
    )}

    <div className="grid gap-6 lg:grid-cols-2">
      {/* LOW STOCK */}
      <section className="rounded-lg bg-white p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Low stock</h2>
          {lowStock.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">
              <AlertTriangle size={14} /> {lowStock.length} {lowStock.length === 1 ? "item" : "items"}
            </span>
          )}
        </div>
        {lowStock.length === 0 ? (
          <p className="text-slate-400">
            {products.length === 0
              ? "Nothing to show until you add products."
              : branches.length === 0
                ? "Add a branch to see low stock."
                : `All products are above their low-stock threshold${branch === "all" ? "" : " in " + (label || "this branch")}.`}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {lowStock.slice(0, 5).map((it, i) => (
              <li key={i} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0">
                  <b className="truncate">{it.productName}</b>
                  <span className="ml-1 text-xs text-slate-400">{it.sku}</span>
                  <div className="text-xs text-slate-500">{it.branchName}</div>
                </span>
                <span className={`shrink-0 rounded px-2 py-1 text-xs font-semibold ${
                  it.qty === 0 ? "bg-red-100 text-red-700" : "bg-amber/20 text-amber-dark"
                }`}>
                  {it.qty} / min {it.minStock}
                </span>
              </li>
            ))}
          </ul>
        )}
        {lowStock.length > 5 && (
          <p className="mt-3 text-xs text-slate-500">
            + {lowStock.length - 5} more —{" "}
            <Link href="/inventory" className="text-amber-dark underline">see Inventory</Link>
          </p>
        )}
      </section>

      {/* RECENT SALES */}
      <section className="rounded-lg bg-white p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Recent sales</h2>
          {recentSales.length > 0 && (
            <Link href="/sales" className="text-sm font-semibold text-amber-dark hover:underline">
              View all →
            </Link>
          )}
        </div>
        {recentSales.length === 0 ? (
          <p className="text-slate-400">
            No sales yet. Complete a sale in POS to see it here.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentSales.map((s) => (
              <li key={s._id} className="flex items-start justify-between gap-2 py-2 text-sm">
                <span className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Receipt size={14} className="shrink-0 text-slate-400" />
                    <b className="font-mono text-xs">{s._id.slice(-6).toUpperCase()}</b>
                    <span className="text-slate-500">· {s.cashierName}</span>
                  </div>
                  <div className="ml-6 truncate text-xs text-slate-500">
                    {itemsSummary(s)}
                    {branch === "all" && <> · {branchName(s.branchId)}</>}
                  </div>
                </span>
                <span className="shrink-0 text-right">
                  <b className="font-display text-base">{kes(s.total)}</b>
                  <div className="text-xs text-slate-400">
                    {new Date(s.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </span>
              </li>
            ))}
          </ul>
        )}
        {recentSales.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            <Link href="/sales" className="text-amber-dark underline">See all sales</Link>
          </p>
        )}
      </section>
    </div>
  </div>;
}