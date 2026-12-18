"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import { useBranch } from "@/components/BranchProvider";
import { kes } from "@/lib/mock";

type DayPoint = { date: string; revenue: number; salesCount: number };
type BranchPoint = { branchId: string; branchName: string; revenue: number; salesCount: number };
type CategoryPoint = { category: string; revenue: number; qty: number };
type TopProduct = { productId: string; sku: string; name: string; revenue: number; qty: number };
type CashierPoint = { cashierId: string; cashierName: string; revenue: number; salesCount: number };

type Summary = {
  totalRevenue: number;
  totalSalesCount: number;
  avgSale: number;
  totalItemsSold: number;
  byDay: DayPoint[];
  byBranch: BranchPoint[];
  byCategory: CategoryPoint[];
  topProducts: TopProduct[];
  byPayment: { cash: number; mobile: number; card: number; credit: number };
  byCashier: CashierPoint[];
  range: { from: string | null; to: string | null };
};

type Preset = "today" | "7d" | "30d" | "month" | "custom";
const presets: [Preset, string][] = [
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["month", "This month"],
  ["custom", "Custom"],
];

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

function rangeFor(preset: Preset, customFrom: string, customTo: string) {
  const now = new Date();
  switch (preset) {
    case "today":
      return { from: startOfDay(now).toISOString(), to: now.toISOString() };
    case "7d": {
      const s = new Date(now); s.setDate(s.getDate() - 6);
      return { from: startOfDay(s).toISOString(), to: now.toISOString() };
    }
    case "30d": {
      const s = new Date(now); s.setDate(s.getDate() - 29);
      return { from: startOfDay(s).toISOString(), to: now.toISOString() };
    }
    case "month": {
      const s = new Date(now); s.setDate(1);
      return { from: startOfDay(s).toISOString(), to: now.toISOString() };
    }
    case "custom": {
      let f = customFrom ? new Date(customFrom) : now;
      let t = customTo ? new Date(customTo) : now;
      if (f > t) [f, t] = [t, f];
      return { from: f.toISOString(), to: t.toISOString() };
    }
  }
}

export default function Reports() {
  const { branch } = useBranch();
  const { user } = useAuth();
  const [preset, setPreset] = useState<Preset>("today");
  const [customFrom, setCustomFrom] = useState(() => toLocalInput(new Date(Date.now() - 6 * 86400000)));
  const [customTo, setCustomTo] = useState(() => toLocalInput(new Date()));
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    setLoading(true);
    setErr("");
    const r = rangeFor(preset, customFrom, customTo);
    const qs = new URLSearchParams({ from: r.from, to: r.to });
    if (branch !== "all") qs.set("branchId", branch);
    api<Summary>(`/reports/summary?${qs}`)
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [preset, customFrom, customTo, branch]);

  const maxDayRevenue = useMemo(
    () => (data ? Math.max(1, ...data.byDay.map((d) => d.revenue)) : 1),
    [data],
  );
  const maxCategoryRevenue = useMemo(
    () => (data ? Math.max(1, ...data.byCategory.map((c) => c.revenue)) : 1),
    [data],
  );
  const paymentTotal = data
    ? data.byPayment.cash + data.byPayment.mobile + data.byPayment.card + data.byPayment.credit
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">Reports</h1>
        <p className="text-slate-500">
          Revenue, products, and cashier breakdowns
          {branch !== "all" ? " · selected branch" : " · all branches"}
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-lg bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {presets.map(([p, label]) => (
            <button key={p} onClick={() => setPreset(p)}
              className={`btn py-2 text-sm ${preset === p ? "bg-ink text-white" : "bg-slate-100"}`}>
              {label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="block text-sm font-medium">From
              <input type="datetime-local" value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="mt-1 h-11 rounded-md border border-slate-300 px-3" />
            </label>
            <label className="block text-sm font-medium">To
              <input type="datetime-local" value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="mt-1 h-11 rounded-md border border-slate-300 px-3" />
            </label>
          </div>
        )}
      </div>

      {err && <p className="rounded-md bg-red-50 px-4 py-2 font-medium text-red-700">{err}</p>}

      {loading && !data && (
        <div className="rounded-lg bg-white p-10 text-center text-slate-500">Loading…</div>
      )}

      {data && (
        <>
          {/* KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-white p-5">
              <div className="text-sm text-slate-500">Revenue</div>
              <div className="font-display text-4xl font-bold">{kes(data.totalRevenue)}</div>
              <div className="mt-1 text-xs text-slate-400">
                {branch === "all" ? "across all branches" : "selected branch"}
              </div>
            </div>
            <div className="rounded-lg bg-white p-5">
              <div className="text-sm text-slate-500">Sales</div>
              <div className="font-display text-4xl font-bold">{data.totalSalesCount}</div>
              <div className="mt-1 text-xs text-slate-400">
                {data.totalSalesCount === 1 ? "transaction" : "transactions"}
              </div>
            </div>
            <div className="rounded-lg bg-white p-5">
              <div className="text-sm text-slate-500">Avg. sale</div>
              <div className="font-display text-4xl font-bold">{kes(data.avgSale)}</div>
              <div className="mt-1 text-xs text-slate-400">per transaction</div>
            </div>
            <div className="rounded-lg bg-white p-5">
              <div className="text-sm text-slate-500">Items sold</div>
              <div className="font-display text-4xl font-bold">{data.totalItemsSold}</div>
              <div className="mt-1 text-xs text-slate-400">total units</div>
            </div>
          </div>

          {/* Revenue by day */}
          <section className="rounded-lg bg-white p-5">
            <h2 className="font-display text-2xl font-bold">Revenue by day</h2>
            {data.byDay.length === 0 ? (
              <p className="mt-3 text-slate-400">No sales in this range.</p>
            ) : (
              <div className={`mt-4 flex h-64 items-end gap-1 overflow-x-auto ${
                data.byDay.length <= 2 ? "mx-auto max-w-xs justify-center" : ""
              }`}>
                {data.byDay.map((d) => {
                  const heightPct = (d.revenue / maxDayRevenue) * 100;
                  const dayLabel = d.date.slice(5);
                  return (
                    <div key={d.date} className="flex min-w-[28px] flex-1 flex-col items-center gap-1">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {d.revenue >= 1000 ? `${(d.revenue / 1000).toFixed(1)}k` : d.revenue}
                      </div>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-t bg-amber transition hover:bg-amber-dark"
                          style={{ height: `${Math.max(heightPct, 2)}%` }}
                          title={`${d.date}: ${kes(d.revenue)} · ${d.salesCount} ${d.salesCount === 1 ? "sale" : "sales"}`}
                        />
                      </div>
                      <div className="text-[10px] text-slate-400">{dayLabel}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Two-column: Branch + Payment */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-lg bg-white p-5">
              <h2 className="font-display text-2xl font-bold">By branch</h2>
              {data.byBranch.length === 0 ? (
                <p className="mt-3 text-slate-400">No data.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {data.byBranch.map((b) => {
                    const pct = data.totalRevenue > 0 ? (b.revenue / data.totalRevenue) * 100 : 0;
                    return (
                      <li key={b.branchId}>
                        <div className="flex justify-between text-sm">
                          <b>{b.branchName}</b>
                          <span className="font-semibold">{kes(b.revenue)}</span>
                        </div>
                        <div className="mt-1 h-2 rounded bg-slate-100">
                          <div className="h-2 rounded bg-ink" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {b.salesCount} {b.salesCount === 1 ? "sale" : "sales"} · {pct.toFixed(1)}%
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-lg bg-white p-5">
              <h2 className="font-display text-2xl font-bold">Payment mix</h2>
              {paymentTotal === 0 ? (
                <p className="mt-3 text-slate-400">No payments in this range.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {([
                    ["cash", "Cash", "bg-emerald"],
                    ["mobile", "Mobile money", "bg-amber"],
                    ["card", "Card", "bg-steel"],
                    ["credit", "Credit accounts", "bg-red-500"],
                  ] as const).map(([k, label, color]) => {
                    const v = data.byPayment[k];
                    const pct = paymentTotal > 0 ? (v / paymentTotal) * 100 : 0;
                    return (
                      <li key={k}>
                        <div className="flex justify-between text-sm">
                          <span>{label}</span>
                          <span className="font-semibold">{kes(v)}</span>
                        </div>
                        <div className="mt-1 h-2 rounded bg-slate-100">
                          <div className={`h-2 rounded ${color}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">{pct.toFixed(1)}%</div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Two-column: Category + Cashier */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-lg bg-white p-5">
              <h2 className="font-display text-2xl font-bold">By category</h2>
              {data.byCategory.length === 0 ? (
                <p className="mt-3 text-slate-400">No data.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {data.byCategory.map((c) => {
                    const pct = (c.revenue / maxCategoryRevenue) * 100;
                    return (
                      <li key={c.category}>
                        <div className="flex justify-between text-sm">
                          <span>{c.category}</span>
                          <span className="font-semibold">{kes(c.revenue)}</span>
                        </div>
                        <div className="mt-1 h-2 rounded bg-slate-100">
                          <div className="h-2 rounded bg-amber" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">{c.qty} units</div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-lg bg-white p-5">
              <h2 className="font-display text-2xl font-bold">By cashier</h2>
              {data.byCashier.length === 0 ? (
                <p className="mt-3 text-slate-400">No data.</p>
              ) : (
                <table className="mt-3 w-full text-left text-sm">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-2">Cashier</th>
                      <th className="text-right">Sales</th>
                      <th className="text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byCashier.map((c) => (
                      <tr key={c.cashierId} className="border-t border-slate-100">
                        <td className="py-2">
                          <b>{c.cashierName}</b>
                          {user && c.cashierId === user.id && (
                            <span className="ml-1 rounded bg-emerald/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-dark">You</span>
                          )}
                        </td>
                        <td className="text-right">{c.salesCount}</td>
                        <td className="text-right font-semibold">{kes(c.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          {/* Top products */}
          <section className="rounded-lg bg-white p-5">
            <h2 className="font-display text-2xl font-bold">Top products</h2>
            {data.topProducts.length === 0 ? (
              <p className="mt-3 text-slate-400">No products sold in this range.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-2">#</th>
                      <th>SKU</th>
                      <th>Product</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p, i) => (
                      <tr key={p.productId} className="border-t border-slate-100">
                        <td className="py-2 text-slate-400">{i + 1}</td>
                        <td className="font-mono text-xs">{p.sku}</td>
                        <td>{p.name}</td>
                        <td className="text-right">{p.qty}</td>
                        <td className="text-right font-semibold">{kes(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}