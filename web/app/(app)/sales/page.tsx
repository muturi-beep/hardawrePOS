"use client";
import { useEffect, useMemo, useState } from "react";
import { X, Printer } from "lucide-react";
import { api } from "@/lib/api";
import { useBranch } from "@/components/BranchProvider";
import { useAuth } from "@/components/AuthProvider";
import { kes } from "@/lib/mock";

type SaleItem = {
  productId: string; sku: string; name: string;
  uom: string; unitPrice: number; qty: number; disc: number; lineTotal: number;
};
type Sale = {
  _id: string;
  branchId: string;
  cashierId: string;
  cashierName: string;
  items: SaleItem[];
  total: number;
  payments: { cash?: number; mobile?: number; card?: number; credit?: number };
  paid: number;
  change: number;
  customerName?: string;
  createdAt: string;
};

export default function Sales() {
  const { branch, branches } = useBranch();
  const { user } = useAuth();
  const isOwner = user?.role === "owner_manager";

  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [range, setRange] = useState<"today" | "all">("today");
  const [onlyMine, setOnlyMine] = useState(false);
  const [receipt, setReceipt] = useState<Sale | null>(null);

  useEffect(() => {
    setLoading(true);
    setErr("");
    const qs = new URLSearchParams();
    if (branch !== "all") qs.set("branchId", branch);
    if (range === "today") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      qs.set("from", start.toISOString());
    }
    api<Sale[]>(`/sales?${qs}`)
      .then((s) => setSales(Array.isArray(s) ? s : []))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [branch, range]);

  const filtered = useMemo(() => {
    if (!onlyMine || !user) return sales;
    return sales.filter((s) => s.cashierId === user.id);
  }, [sales, onlyMine, user]);

  const totals = useMemo(() => ({
    revenue: filtered.reduce((s, x) => s + x.total, 0),
    count: filtered.length,
  }), [filtered]);

  const branchName = (id: string) => branches.find((b) => b._id === id)?.name ?? "—";
  const itemSummary = (s: Sale) => s.items.map((it) => `${it.qty}× ${it.name}`).join(", ");
  const payBreakdown = (s: Sale) => {
    const parts: string[] = [];
    const p = s.payments || {};
    if (p.cash) parts.push(`Cash ${kes(p.cash)}`);
    if (p.mobile) parts.push(`Mobile ${kes(p.mobile)}`);
    if (p.card) parts.push(`Card ${kes(p.card)}`);
    if (p.credit) parts.push(`Credit ${kes(p.credit)}`);
    return parts.join(" · ") || "—";
  };

  // Escape closes the receipt modal
  useEffect(() => {
    if (!receipt) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setReceipt(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [receipt]);

  const receiptBranch = receipt ? branches.find((b) => b._id === receipt.branchId) : null;

  return <div className="mx-auto max-w-6xl space-y-5">
    <div>
      <h1 className="font-display text-4xl font-bold">Sales</h1>
      <p className="text-slate-500">
        {isOwner ? "Every completed sale, from every register." : "Every sale on your branch."}
      </p>
    </div>

    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white">
        {(["today", "all"] as const).map((r) =>
          <button key={r} onClick={() => setRange(r)}
            className={`px-4 py-2 text-sm font-semibold transition ${range === r ? "bg-ink text-white" : "hover:bg-slate-50"}`}>
            {r === "today" ? "Today" : "All time"}
          </button>)}
      </div>
      {!isOwner && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          Only my sales
        </label>
      )}
      <div className="ml-auto flex items-center gap-4 text-sm text-slate-500">
        <span><b className="text-ink">{totals.count}</b> {totals.count === 1 ? "sale" : "sales"}</span>
        <span><b className="text-ink">{kes(totals.revenue)}</b> total</span>
      </div>
    </div>

    {err && <p className="rounded-md bg-red-50 px-4 py-2 font-medium text-red-700">{err}</p>}

    {loading ? (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">Loading…</div>
    ) : filtered.length === 0 ? (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">
        {sales.length === 0
          ? (range === "today"
            ? "No sales yet today. Complete a sale in POS to see it here."
            : "No sales yet.")
          : "No sales match this filter."}
      </div>
    ) : (
      <div className="overflow-x-auto rounded-lg bg-white">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-sm text-slate-500">
            <tr>
              <th className="p-4">When</th>
              <th>Ref</th>
              <th>Cashier</th>
              <th>Items</th>
              <th className="text-right">Total</th>
              <th>Payment</th>
              {isOwner && branch === "all" && <th>Branch</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s._id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap p-4 text-sm text-slate-600">
                  {new Date(s.createdAt).toLocaleString()}
                </td>
                <td className="font-mono text-xs">{s._id.slice(-6).toUpperCase()}</td>
                <td>
                  <div className="font-medium">{s.cashierName}</div>
                  {user && s.cashierId === user.id && (
                    <span className="mt-0.5 inline-block rounded bg-emerald/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-dark">
                      You
                    </span>
                  )}
                  {s.customerName && <div className="text-xs text-slate-500">{s.customerName}</div>}
                </td>
                <td className="max-w-xs text-sm text-slate-600">
                  <div className="line-clamp-2" title={itemSummary(s)}>{itemSummary(s)}</div>
                </td>
                <td className="text-right font-display text-xl font-bold">{kes(s.total)}</td>
                <td className="text-xs text-slate-600">{payBreakdown(s)}</td>
                {isOwner && branch === "all" && <td className="text-sm">{branchName(s.branchId)}</td>}
                <td className="p-3 text-right">
                  <button
                    onClick={() => setReceipt(s)}
                    className="btn bg-slate-100 py-1.5 text-xs"
                    title="Open receipt"
                  >
                    Receipt
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}

    {/* RECEIPT MODAL */}
    {receipt && (
      <div
        className="fixed inset-0 z-30 grid place-items-center bg-ink/60 p-4"
        onClick={() => setReceipt(null)}
      >
        <div
          className="print-area max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-6"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold">{user?.business || "Hardware POS"}</h2>
            <p className="text-sm text-slate-500">{receiptBranch?.name || branchName(receipt.branchId)}</p>
            {receiptBranch && (receiptBranch.location || receiptBranch.phone) && (
              <p className="text-xs text-slate-500">
                {[receiptBranch.location, receiptBranch.phone].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          {/* Meta */}
          <div className="mt-3 space-y-0.5 border-t border-dashed border-slate-300 pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Receipt</span>
              <b className="font-mono">{receipt._id.slice(-6).toUpperCase()}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date</span>
              <span>{new Date(receipt.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cashier</span>
              <span>{receipt.cashierName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Customer</span>
              <span>{receipt.customerName || "Walk-in"}</span>
            </div>
          </div>

          {/* Items */}
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-1.5">Item</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Price</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {receipt.items.map((it, i) => (
                <tr key={i} className="border-b border-slate-100 align-top">
                  <td className="py-1.5">
                    <div>{it.name}</div>
                    <div className="text-[10px] text-slate-400">{it.sku}</div>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    {it.qty} <span className="text-xs text-slate-500">{it.uom}</span>
                  </td>
                  <td className="whitespace-nowrap text-right text-xs text-slate-600">
                    {it.unitPrice.toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap text-right font-semibold">
                    {it.lineTotal.toLocaleString()}
                    {it.disc > 0 && (
                      <div className="text-[10px] font-normal text-emerald-dark">−{it.disc}%</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Total */}
          <div className="mt-2 flex items-end justify-between border-t-2 border-ink pt-2">
            <span className="font-display text-lg font-bold">TOTAL</span>
            <span className="font-display text-3xl font-bold">{kes(receipt.total)}</span>
          </div>

          {/* Payments */}
          <div className="mt-3 space-y-0.5 border-t border-dashed border-slate-300 pt-3 text-sm">
            {(receipt.payments?.cash || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Cash</span>
                <span>{kes(receipt.payments.cash!)}</span>
              </div>
            )}
            {(receipt.payments?.mobile || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Mobile money</span>
                <span>{kes(receipt.payments.mobile!)}</span>
              </div>
            )}
            {(receipt.payments?.card || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Card</span>
                <span>{kes(receipt.payments.card!)}</span>
              </div>
            )}
            {(receipt.payments?.credit || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Credit</span>
                <span>{kes(receipt.payments.credit!)}</span>
              </div>
            )}
            {receipt.change > 0 && (
              <div className="flex justify-between border-t border-slate-100 pt-1 text-slate-600">
                <span>Change given</span>
                <span>{kes(receipt.change)}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <p className="mt-4 text-center text-xs text-slate-400">
            Thank you for your business!
          </p>

          {/* Actions (hidden in print) */}
          <div className="no-print mt-5 flex gap-2">
            <button
              onClick={() => window.print()}
              className="btn flex-1 bg-amber text-ink hover:brightness-95"
            >
              <Printer size={16} /> Print receipt
            </button>
            <button
              onClick={() => setReceipt(null)}
              className="btn flex-1 bg-slate-100"
            >
              <X size={16} /> Close
            </button>
          </div>
        </div>
      </div>
    )}
  </div>;
}