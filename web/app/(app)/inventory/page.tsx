"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "@/lib/api";
import { useProducts } from "@/components/ProductsProvider";
import { useBranch } from "@/components/BranchProvider";
import { useAuth } from "@/components/AuthProvider";
import AddProductForm from "@/components/AddProductForm";

type EditTarget = { productId: string; branchId: string; name: string; branchName: string; current: number };

export default function Inventory() {
  const { products, loaded, reload } = useProducts();
  const { branch, branches } = useBranch();
  const { user } = useAuth();
  const isOwner = user?.role === "owner_manager";

  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [value, setValue] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);

  const openEdit = (t: EditTarget) => {
    setEditing(t);
    setValue(t.current);
    setErr("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setErr("");
    try {
      await api(`/products/${editing.productId}/stock`, {
        method: "PATCH",
        body: { branchId: editing.branchId, value },
      });
      await reload();
      setEditing(null);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  if (!loaded) return <div className="p-8 text-center text-slate-500">Loading…</div>;

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl font-bold">Inventory</h1>
        <p className="text-slate-500">Live stock at every branch, side by side.</p>
      </div>
      {isOwner && (
        <button
          onClick={() => setAddingProduct(!addingProduct)}
          className="btn bg-amber text-ink hover:brightness-95"
        >
          {addingProduct ? "Cancel" : "+ Add product"}
        </button>
      )}
    </div>

    {/* Add product form — owner only */}
    {isOwner && addingProduct && (
      <section className="rounded-lg bg-white p-5">
        <h2 className="mb-1 font-display text-2xl font-bold">New product</h2>
        <p className="mb-3 text-sm text-slate-500">
          The new product appears in the inventory table below immediately.
        </p>
        <AddProductForm
          onDone={() => setAddingProduct(false)}
          onCancel={() => setAddingProduct(false)}
        />
      </section>
    )}

    {branches.length === 0 ? (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">
        Create a branch first — Settings → Branches &amp; Staff.
      </div>
    ) : products.length === 0 ? (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">
        {isOwner
          ? "No products yet. Click + Add product to create your first one."
          : "No products yet. Ask your owner to add products."}
      </div>
    ) : (
      <div className="overflow-x-auto rounded-lg bg-white">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-sm text-slate-500">
            <tr>
              <th className="p-4">Item</th>
              {branches.map((b) => (
                <th key={b._id} className={`p-4 ${branch === b._id ? "text-ink" : ""}`}>
                  {b.name}
                  <div className="text-xs font-normal">{b.location || b.code}</div>
                </th>
              ))}
              <th className="p-4">All branches</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const total = branches.reduce((s, b) => s + (p.stockByBranch[b._id] || 0), 0);
              return (
                <tr key={p._id} className="border-t border-slate-100">
                  <td className="p-4 font-medium">
                    {p.name}
                    <div className="text-xs text-slate-400">
                      {p.sku} · per {p.uoms[0]?.u} · min {p.minStock}
                    </div>
                  </td>
                  {branches.map((b) => {
                    const n = p.stockByBranch[b._id] ?? 0;
                    const low = n <= p.minStock && n > 0;
                    const out = n === 0;
                    return (
                      <td key={b._id} className={`p-4 ${branch === b._id ? "bg-amber/10" : ""}`}>
                        <span className={`inline-flex items-center gap-1 rounded px-2 py-1 text-sm font-semibold ${
                          out ? "bg-red-100 text-red-700"
                          : low ? "bg-amber/20 text-amber-dark"
                          : "bg-emerald/15 text-emerald-dark"
                        }`}>
                          {n}
                          {isOwner && (
                            <button
                              type="button"
                              aria-label="Adjust stock"
                              title="Adjust stock"
                              onClick={() => openEdit({ productId: p._id, branchId: b._id, name: p.name, branchName: b.name, current: n })}
                              className="ml-1 text-slate-400 hover:text-ink"
                            >
                              <Pencil size={12} />
                            </button>
                          )}
                        </span>
                      </td>
                    );
                  })}
                  <td className="p-4 font-display text-xl font-bold">{total}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
    <p className="text-sm text-slate-500">
      Green is in stock, amber is at or below the item&apos;s minimum, red is out of stock.
      {isOwner && " Click the pencil next to any number to adjust it."}
    </p>

    {/* ADJUST STOCK modal — owner only */}
    {editing && (
      <div className="fixed inset-0 z-20 grid place-items-center bg-ink/60 p-4" onClick={() => setEditing(null)}>
        <form onSubmit={save} className="w-full max-w-sm space-y-3 rounded-lg bg-white p-6" onClick={(e) => e.stopPropagation()}>
          <div>
            <h2 className="font-display text-2xl font-bold">Adjust stock</h2>
            <p className="text-sm text-slate-500">{editing.name} · {editing.branchName}</p>
          </div>
          <label className="block text-sm font-medium">
            New stock quantity
            <input
              type="number"
              min={0}
              step="0.5"
              required
              autoFocus
              value={value}
              onChange={(e) => setValue(+e.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-slate-300 px-3"
            />
          </label>
          <p className="text-xs text-slate-500">
            Set to <b>0</b> to remove all stock from this branch. For moving stock between branches use Transfers; for damage/loss use Damage &amp; Yard Loss.
          </p>
          {err && <p className="text-sm font-medium text-red-600">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="btn bg-slate-100">Cancel</button>
            <button disabled={busy} className="btn bg-emerald text-white disabled:opacity-60">
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    )}
  </div>;
}