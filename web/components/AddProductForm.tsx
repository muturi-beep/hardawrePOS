"use client";
import { useState } from "react";
import { useProducts } from "./ProductsProvider";
import { useBranch } from "./BranchProvider";
import type { Product } from "@/lib/products";

const inp = "h-11 w-full rounded-md border border-slate-300 px-3";

export default function AddProductForm({
  initial,
  onDone,
  onCancel,
}: {
  initial?: Product;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { create: createProduct, update: updateProduct } = useProducts();
  const { branches } = useBranch();
  const isEdit = !!initial;

  const [pf, setPf] = useState({
    sku: initial?.sku ?? "",
    name: initial?.name ?? "",
    category: initial?.category ?? "",
    minStock: initial?.minStock ?? 20,
    active: initial?.active ?? true,
    uoms: (initial?.uoms ?? [{ u: "pcs", price: 0 }]) as { u: string; price: number }[],
  });
  const [branchId, setBranchId] = useState("");
  const [initialStock, setInitialStock] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const uoms = pf.uoms.filter((u) => u.u.trim() && u.price >= 0);
    if (uoms.length === 0) { setErr("Add at least one unit with a price."); return; }

    // Add-mode pairing rules:
    if (!isEdit) {
      if (initialStock > 0 && !branchId) {
        setErr("Pick a branch if you're setting an initial stock.");
        return;
      }
    }

    setBusy(true);
    try {
      if (isEdit && initial) {
        await updateProduct(initial._id, {
          name: pf.name.trim(),
          category: pf.category.trim(),
          minStock: pf.minStock,
          uoms,
          active: pf.active,
        });
      } else {
        const payload: any = {
          sku: pf.sku.trim(),
          name: pf.name.trim(),
          category: pf.category.trim(),
          minStock: pf.minStock,
          uoms,
        };
        if (branchId && initialStock > 0) {
          payload.branchId = branchId;
          payload.initialStock = initialStock;
        }
        await createProduct(payload);
      }
      onDone?.();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  return <form onSubmit={submit} className="space-y-3 rounded-md bg-slate-50 p-4">
    <div className="grid gap-3 sm:grid-cols-4">
      <input required placeholder="SKU (e.g. CEM-50)" value={pf.sku}
        onChange={(e) => setPf({ ...pf, sku: e.target.value })}
        disabled={isEdit}
        className={inp + (isEdit ? " bg-slate-100 text-slate-500" : "")} />
      <input required placeholder="Name" value={pf.name}
        onChange={(e) => setPf({ ...pf, name: e.target.value })} className={inp + " sm:col-span-2"} />
      <input required placeholder="Category" value={pf.category}
        onChange={(e) => setPf({ ...pf, category: e.target.value })} className={inp} />
    </div>

    <div className="grid gap-3 sm:grid-cols-4">
      <label className="block text-sm font-medium sm:col-span-1">Low-stock threshold
  <input type="number" min={0} value={pf.minStock}
    onChange={(e) => setPf({ ...pf, minStock: +e.target.value })}
    className={inp + " mt-1"} />
  <span className="mt-1 block text-xs font-normal text-slate-500">
    Flags as low when stock ≤ this
  </span>
</label>
      <div className="sm:col-span-3">
        <div className="mb-1 text-sm font-medium">Units of measure</div>
        <div className="space-y-2">
          {pf.uoms.map((u, i) => (
            <div key={i} className="grid grid-cols-12 gap-2">
              <input placeholder="unit (bag, pcs, m…)" value={u.u}
                onChange={(e) => setPf({ ...pf, uoms: pf.uoms.map((x, j) => j === i ? { ...x, u: e.target.value } : x) })}
                className={inp + " col-span-6"} />
              <input type="number" min={0} placeholder="price" value={u.price || ""}
                onChange={(e) => setPf({ ...pf, uoms: pf.uoms.map((x, j) => j === i ? { ...x, price: +e.target.value } : x) })}
                className={inp + " col-span-4"} />
              {pf.uoms.length > 1 && (
                <button type="button"
                  onClick={() => setPf({ ...pf, uoms: pf.uoms.filter((_, j) => j !== i) })}
                  className="btn col-span-2 bg-slate-200 py-2 text-sm">×</button>
              )}
            </div>
          ))}
        </div>
        <button type="button"
          onClick={() => setPf({ ...pf, uoms: [...pf.uoms, { u: "", price: 0 }] })}
          className="btn mt-2 bg-slate-100 py-1.5 text-sm">+ Add unit</button>
      </div>
    </div>

    {/* ADD MODE: optional initial stock at a chosen branch */}
    {!isEdit && branches.length > 0 && (
      <div className="grid gap-3 rounded-md border border-slate-200 bg-white p-3 sm:grid-cols-2">
        <div className="text-sm font-medium sm:col-span-2">
          Initial stock <span className="font-normal text-slate-500">(optional — leave blank to start at 0 everywhere)</span>
        </div>
        <label className="block text-sm font-medium">Branch
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inp + " mt-1"}>
            <option value="">— None —</option>
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Quantity
          <input type="number" min={0} step="0.5" value={initialStock || ""} placeholder="0"
            onChange={(e) => setInitialStock(+e.target.value)}
            className={inp + " mt-1"} />
        </label>
      </div>
    )}

    {/* EDIT MODE: active toggle */}
    {isEdit && (
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={pf.active} onChange={(e) => setPf({ ...pf, active: e.target.checked })} />
        Active <span className="font-normal text-slate-500">(uncheck to hide from POS)</span>
      </label>
    )}

    {err && <p className="text-sm font-medium text-red-600">{err}</p>}
    <div className="flex items-center justify-end gap-2">
      {onCancel && <button type="button" onClick={onCancel} className="btn bg-slate-100">Cancel</button>}
      <button disabled={busy} className="btn bg-emerald text-white disabled:opacity-60">
        {busy ? "Saving…" : isEdit ? "Save changes" : "Save product"}
      </button>
    </div>
  </form>;
}