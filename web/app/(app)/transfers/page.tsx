"use client";
import { useMemo, useState } from "react";
import { useProducts } from "@/components/ProductsProvider";
import { useBranch } from "@/components/BranchProvider";
import { useStock } from "@/components/StockProvider";
import { useAuth } from "@/components/AuthProvider";
import AddProductForm from "@/components/AddProductForm";

const next: Record<string, string> = {
  pending: "Mark in transit",
  in_transit: "Mark received",
  received: "",
};
const tone: Record<string, string> = {
  pending: "bg-slate-100 text-slate-700",
  in_transit: "bg-amber/20 text-amber-dark",
  received: "bg-emerald/15 text-emerald-dark",
};
const sel = "mt-1 h-11 w-full rounded-md border border-slate-300 px-3";

export default function Transfers() {
  const { products } = useProducts();
  const { branches } = useBranch();
  const { transfers, request, advance } = useStock();
  const { user } = useAuth();
  const canAddProduct = user?.role === "owner_manager";

  const [addingProduct, setAddingProduct] = useState(false);
  const [pid, setPid] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [qty, setQty] = useState(10);
  const [err, setErr] = useState<string | null>(null);

  const effPid = pid || products[0]?._id || "";
  const effFrom = from || branches[0]?._id || "";
  const effTo = useMemo(
    () => to || branches.find((b) => b._id !== effFrom)?._id || branches[0]?._id || "",
    [to, branches, effFrom],
  );

  const product = (id: string) => products.find((x) => x._id === id);
  const branch = (id: string) => branches.find((x) => x._id === id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await request({ productId: effPid, fromBranchId: effFrom, toBranchId: effTo, qty });
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return <div className="mx-auto max-w-5xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl font-bold">Stock transfers</h1>
        <p className="text-slate-500">Ask another branch for stock and follow it until it arrives.</p>
      </div>
      {canAddProduct && (
        <button
          onClick={() => setAddingProduct(!addingProduct)}
          className="btn bg-amber text-ink hover:brightness-95"
        >
          {addingProduct ? "Cancel" : "+ Add product"}
        </button>
      )}
    </div>

    {canAddProduct && addingProduct && <section className="rounded-lg bg-white p-5">
      <h2 className="mb-1 font-display text-2xl font-bold">New product</h2>
      <p className="mb-3 text-sm text-slate-500">
        The new product appears in the transfer dropdown immediately.
      </p>
      <AddProductForm
        onDone={() => setAddingProduct(false)}
        onCancel={() => setAddingProduct(false)}
      />
    </section>}

    {branches.length < 2 ? (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">
        You need at least two branches to transfer stock. Add another branch in Settings → Branches &amp; Staff.
      </div>
    ) : (
      <>
        <form onSubmit={submit} className="grid gap-4 rounded-lg bg-white p-5 sm:grid-cols-5">
          <label className="text-sm font-medium sm:col-span-2">
            Item
            <select className={sel} value={effPid} onChange={(e) => setPid(e.target.value)}>
              {products.length === 0 && <option value="">No products yet</option>}
              {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            From
            <select className={sel} value={effFrom} onChange={(e) => setFrom(e.target.value)}>
              {branches.map((b) => {
                const q = product(effPid)?.stockByBranch[b._id] ?? 0;
                return <option key={b._id} value={b._id}>{b.name} ({q})</option>;
              })}
            </select>
          </label>
          <label className="text-sm font-medium">
            To
            <select className={sel} value={effTo} onChange={(e) => setTo(e.target.value)}>
              {branches.map((b) => {
                const q = product(effPid)?.stockByBranch[b._id] ?? 0;
                return <option key={b._id} value={b._id}>{b.name} ({q})</option>;
              })}
            </select>
          </label>
          <label className="text-sm font-medium">
            Quantity
            <input type="number" min="1" className={sel} value={qty} onChange={(e) => setQty(+e.target.value)} />
          </label>
          <div className="flex items-center gap-3 sm:col-span-5">
            <button className="btn bg-amber text-ink hover:brightness-95">Request transfer</button>
            {err && <span className="font-medium text-red-600">{err}</span>}
          </div>
        </form>

        <div className="overflow-x-auto rounded-lg bg-white">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-sm text-slate-500">
              <tr>
                <th className="p-4">Ref</th>
                <th>Item</th>
                <th>Route</th>
                <th>Qty</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {transfers.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-slate-400">
                  No transfers yet. Request one above.
                </td></tr>
              )}
              {transfers.map((t) => (
                <tr key={t._id} className="border-t border-slate-100">
                  <td className="p-4 font-semibold">{t._id.slice(-6).toUpperCase()}</td>
                  <td>{product(t.productId)?.name ?? t.productId}</td>
                  <td>{branch(t.fromBranchId)?.name ?? "?"} → {branch(t.toBranchId)?.name ?? "?"}</td>
                  <td>{t.qty}</td>
                  <td>
                    <span className={`rounded px-2 py-1 text-xs font-semibold ${tone[t.status]}`}>
                      {t.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    {t.status !== "received" && (
                      <button
                        onClick={() => advance(t._id).catch((e) => setErr(e.message))}
                        className="btn bg-ink py-2 text-sm text-white"
                      >
                        {next[t.status]}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )}
  </div>;
}