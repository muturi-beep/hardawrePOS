"use client";
import { useMemo, useState } from "react";
import { useProducts } from "@/components/ProductsProvider";
import { useBranch } from "@/components/BranchProvider";
import { useStock } from "@/components/StockProvider";

const reasons = ["Broken tiles", "Torn cement bag", "Cable off-cut", "Weather damage", "Theft / unknown", "Other"];

export default function Losses() {
  const { products } = useProducts();
  const { branches } = useBranch();
  const { losses, writeOff } = useStock();

  const [pid, setPid] = useState("");
  const [bid, setBid] = useState("");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState(reasons[0]);
  const [err, setErr] = useState<string | null>(null);
  const sel = "mt-1 h-11 w-full rounded-md border border-slate-300 px-3";

  const effPid = pid || products[0]?._id || "";
  const effBid = bid || branches[0]?._id || "";

  const stockAt = useMemo(
    () => products.find((p) => p._id === effPid)?.stockByBranch[effBid] ?? 0,
    [products, effPid, effBid],
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await writeOff({ productId: effPid, branchId: effBid, qty, reason });
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="font-display text-4xl font-bold">Damage &amp; yard loss</h1>
        <p className="text-slate-500">Log broken, torn or cut-off stock so counts stay accurate.</p>
      </div>

      <form onSubmit={submit} className="grid gap-4 rounded-lg bg-white p-5 sm:grid-cols-5">
        <label className="text-sm font-medium sm:col-span-2">
          Item
          <select className={sel} value={effPid} onChange={(e) => setPid(e.target.value)}>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Branch
          <select className={sel} value={effBid} onChange={(e) => setBid(e.target.value)}>
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Quantity
          <input type="number" min="0.5" step="0.5" className={sel} value={qty} onChange={(e) => setQty(+e.target.value)} />
        </label>
        <label className="text-sm font-medium">
          Reason
          <select className={sel} value={reason} onChange={(e) => setReason(e.target.value)}>
            {reasons.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-3 sm:col-span-5">
          <button className="btn bg-amber text-ink hover:brightness-95">Log loss</button>
          <span className="text-sm text-slate-500">Current stock: {stockAt}</span>
          {err && <span className="font-medium text-red-600">{err}</span>}
        </div>
      </form>

      <div className="rounded-lg bg-white p-5">
        <h2 className="mb-2 font-display text-2xl font-bold">Loss log</h2>
        {losses.length === 0 ? (
          <p className="text-slate-400">Nothing logged yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {losses.map((l) => (
              <li key={l._id} className="flex justify-between py-2">
                <span>
                  <b>{l.qty}</b> × {products.find((p) => p._id === l.productId)?.name ?? l.productId} ·{" "}
                  {branches.find((b) => b._id === l.branchId)?.name ?? l.branchId}
                </span>
                <span className="text-slate-500">
                  {l.reason} · {new Date(l.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}