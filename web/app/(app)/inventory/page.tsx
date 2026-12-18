"use client";
import { useRef, useState } from "react";
import { Pencil, Upload, Download } from "lucide-react";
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
  const [msg, setMsg] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const exportProducts = async () => {
    try {
      const data = await api<{ products: any[] }>("/products/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `products-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setMsg(`Exported ${data.products.length} product${data.products.length === 1 ? "" : "s"}`);
      setTimeout(() => setMsg(""), 4000);
    } catch (e: any) {
      setMsg(`Export failed: ${e.message}`);
      setTimeout(() => setMsg(""), 5000);
    }
  };

  const importProducts = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportBusy(true);
    setMsg("");
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const products = Array.isArray(parsed) ? parsed : parsed.products;
      if (!Array.isArray(products) || products.length === 0) {
        throw new Error("No products found in the file");
      }
      const res = await api<{ created: number; skipped: number; stockApplied: number; errors: { sku: string; error: string }[] }>(
        "/products/import",
        { method: "POST", body: { products } },
      );
      await reload();
      const parts = [`${res.created} created`];
      if (res.skipped) parts.push(`${res.skipped} skipped (SKU exists)`);
      if (res.stockApplied) parts.push(`${res.stockApplied} with stock applied`);
      if (res.errors?.length) {
        parts.push(`${res.errors.length} error${res.errors.length === 1 ? "" : "s"} (first: ${res.errors[0].sku} — ${res.errors[0].error})`);
      }
      setMsg(parts.join(" · "));
      setTimeout(() => setMsg(""), 8000);
    } catch (e: any) {
      setMsg(`Import failed: ${e.message}`);
      setTimeout(() => setMsg(""), 5000);
    }
    setImportBusy(false);
    e.target.value = ""; // allow re-selecting the same file
  };

  if (!loaded) return <div className="p-8 text-center text-slate-500">Loading…</div>;

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl font-bold">Inventory</h1>
        <p className="text-slate-500">Live stock at every branch, side by side.</p>
      </div>
      {isOwner && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setAddingProduct(!addingProduct)}
            className="btn bg-amber text-ink hover:brightness-95"
          >
            {addingProduct ? "Cancel" : "+ Add product"}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={importBusy}
            className="btn bg-slate-100 hover:bg-slate-200 disabled:opacity-60"
            title="Import products from a JSON file exported earlier"
          >
            <Upload size={16} /> {importBusy ? "Importing…" : "Import"}
          </button>
          <button
            onClick={exportProducts}
            className="btn bg-slate-100 hover:bg-slate-200"
            title="Download all products as a JSON file"
          >
            <Download size={16} /> Export
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={importProducts}
            className="hidden"
          />
        </div>
      )}
    </div>

    {msg && (
      <p className="rounded-md bg-emerald/15 px-4 py-2 text-sm font-medium text-emerald-dark">
        {msg}
      </p>
    )}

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
          ? "No products yet. Click + Add product to create your first one, or Import a saved JSON file."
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