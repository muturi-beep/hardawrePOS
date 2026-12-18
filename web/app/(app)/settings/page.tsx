"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { api } from "@/lib/api";
import { useBranch, type Branch } from "@/components/BranchProvider";
import { access, roleLabel, type Role } from "@/lib/access";
import { useProducts } from "@/components/ProductsProvider";
import { useAuth } from "@/components/AuthProvider";
import AddProductForm from "@/components/AddProductForm";
import type { Product } from "@/lib/products";

type Staff = { _id: string; name: string; email: string; role: Role; branchIds: string[]; active: boolean };
const pages: [string, string][] = [
  ["/dashboard", "Dashboard"], ["/pos", "POS Terminal"], ["/sales", "Sales"],
  ["/reports", "Reports"], ["/inventory", "Inventory"],
  ["/transfers", "Stock Transfers"], ["/customers", "Contractors & Credit"],
  ["/deliveries", "Deliveries / Gate Pass"], ["/losses", "Damage & Yard Loss"],
  ["/subscription", "Subscription"], ["/settings", "Branches & Staff"],
];
const inp = "h-11 w-full rounded-md border border-slate-300 px-3";
const roles: Role[] = ["owner_manager", "cashier", "stock_manager"];

export default function BranchesAndStaff() {
  const { branches, loaded, reload } = useBranch();
  const { products } = useProducts();
  const { user } = useAuth();
  const isOwner = user?.role === "owner_manager";

  const [staff, setStaff] = useState<Staff[]>([]);
  const [err, setErr] = useState("");
  const [addingBranch, setAddingBranch] = useState(false);
  const [bf, setBf] = useState({ name: "", location: "", phone: "" });
  const [openBranch, setOpenBranch] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [ef, setEf] = useState({ name: "", location: "", phone: "" });
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [sf, setSf] = useState({ name: "", email: "", password: "", role: "cashier" });
  const [addingProduct, setAddingProduct] = useState(false);
  const [editStaffId, setEditStaffId] = useState<string | null>(null);
  const [esf, setEsf] = useState({ name: "", email: "", role: "cashier" as Role, active: true, branchId: "" });
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Branch | null>(null);
  const [deleteErr, setDeleteErr] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadStaff = useCallback(
    () => api<Staff[]>("/users").then(setStaff).catch((e) => setErr(e.message)),
    [],
  );
  useEffect(() => { loadStaff(); }, [loadStaff]);

  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try { await fn(); } catch (e: any) { setErr(e.message); }
  };

  const addBranch = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api("/branches", { method: "POST", body: bf });
      setBf({ name: "", location: "", phone: "" });
      setAddingBranch(false);
      await reload();
    });
  };
  const saveBranch = (id: string) => run(async () => {
    await api(`/branches/${id}`, { method: "PATCH", body: ef });
    setEditing(null);
    await reload();
  });
  const addStaff = (e: React.FormEvent, branchId: string) => {
    e.preventDefault();
    run(async () => {
      await api("/users", { method: "POST", body: { ...sf, branchId } });
      setSf({ name: "", email: "", password: "", role: "cashier" });
      setAddingFor(null);
      await loadStaff();
    });
  };
  const toggle = (s: Staff) => run(async () => {
    await api(`/users/${s._id}`, { method: "PATCH", body: { active: !s.active } });
    await loadStaff();
  });
  const startEdit = (b: Branch) => {
    setEditing(b._id);
    setEf({ name: b.name, location: b.location || "", phone: b.phone || "" });
  };
  const startEditStaff = (s: Staff) => {
    setEditStaffId(s._id);
    setEsf({ name: s.name, email: s.email, role: s.role, active: s.active, branchId: s.branchIds[0] || "" });
  };
  const saveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStaffId) return;
    run(async () => {
      const payload: any = {
        name: esf.name.trim(),
        email: esf.email.trim(),
        role: esf.role,
        active: esf.active,
      };
      if (esf.role !== "owner_manager" && esf.branchId) payload.branchId = esf.branchId;
      await api(`/users/${editStaffId}`, { method: "PATCH", body: payload });
      setEditStaffId(null);
      await loadStaff();
    });
  };
  const toggleBranch = (id: string) => {
    setOpenBranch(openBranch === id ? null : id);
    setEditing(null);
    setAddingFor(null);
  };
  const openDelete = (b: Branch) => {
    setConfirmDelete(b);
    setDeleteErr("");
  };
  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleteBusy(true);
    setDeleteErr("");
    try {
      await api(`/branches/${confirmDelete._id}`, { method: "DELETE" });
      setConfirmDelete(null);
      setOpenBranch(null);
      await reload();
    } catch (e: any) {
      setDeleteErr(e.message);
    }
    setDeleteBusy(false);
  };

  return <div className="mx-auto max-w-5xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl font-bold">Branches &amp; staff</h1>
        <p className="text-slate-500">Create your branches, then add cashiers and stock managers to each one.</p>
      </div>
      <button onClick={() => setAddingBranch(!addingBranch)} className="btn bg-amber text-ink hover:brightness-95">
        {addingBranch ? "Cancel" : "+ Add branch"}
      </button>
    </div>

    {err && <p className="rounded-md bg-red-50 px-4 py-2 font-medium text-red-700">{err}</p>}

    {addingBranch && <form onSubmit={addBranch} className="grid gap-3 rounded-lg bg-white p-5 sm:grid-cols-4">
      <input required placeholder="Branch name" value={bf.name} onChange={(e) => setBf({ ...bf, name: e.target.value })} className={inp} />
      <input placeholder="Location" value={bf.location} onChange={(e) => setBf({ ...bf, location: e.target.value })} className={inp} />
      <input placeholder="Phone" value={bf.phone} onChange={(e) => setBf({ ...bf, phone: e.target.value })} className={inp} />
      <button className="btn bg-ink text-white">Save branch</button>
    </form>}

    {loaded && branches.length === 0 && !addingBranch && (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">
        You have no branches yet. Click <b>+ Add branch</b> to create your first one.
      </div>
    )}

    {branches.map((b) => {
      const people = staff.filter((s) => s.branchIds.includes(b._id));
      const isOpen = openBranch === b._id;
      return <section key={b._id} className="overflow-hidden rounded-lg bg-white">
        <button
          type="button"
          onClick={() => toggleBranch(b._id)}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50"
        >
          <div className="min-w-0">
            <span className="font-display text-2xl font-bold">{b.name}</span>
            <span className="ml-3 text-sm text-slate-500">
              {people.length} {people.length === 1 ? "staff member" : "staff members"}
            </span>
          </div>
          <ChevronDown size={20}
            className={`shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && <div className="border-t border-slate-100 p-5">
          {editing === b._id
            ? <div className="grid gap-3 sm:grid-cols-5">
                <input value={ef.name} onChange={(e) => setEf({ ...ef, name: e.target.value })} className={inp} />
                <input placeholder="Location" value={ef.location} onChange={(e) => setEf({ ...ef, location: e.target.value })} className={inp} />
                <input placeholder="Phone" value={ef.phone} onChange={(e) => setEf({ ...ef, phone: e.target.value })} className={inp} />
                <button onClick={() => saveBranch(b._id)} className="btn bg-emerald text-white">Save</button>
                <button onClick={() => setEditing(null)} className="btn bg-slate-100">Cancel</button>
              </div>
            : <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-sm text-slate-500">
                  {[b.location, b.phone].filter(Boolean).join(" · ") || "No location or phone yet"}
                </p>
                <div className="flex gap-2">
                  <button onClick={() => startEdit(b)} className="btn bg-slate-100 py-2 text-sm">Edit branch</button>
                  <button onClick={() => setAddingFor(addingFor === b._id ? null : b._id)} className="btn bg-ink py-2 text-sm text-white">+ Add staff</button>
                  {isOwner && (
                    <button onClick={() => openDelete(b)} className="btn bg-red-100 py-2 text-sm text-red-700 hover:bg-red-200">
                      Delete
                    </button>
                  )}
                </div>
              </div>}

          {addingFor === b._id && <form onSubmit={(e) => addStaff(e, b._id)} className="mt-4 grid gap-3 rounded-md bg-slate-50 p-4 sm:grid-cols-5">
            <input required placeholder="Full name" value={sf.name} onChange={(e) => setSf({ ...sf, name: e.target.value })} className={inp} />
            <input required type="email" placeholder="Email" value={sf.email} onChange={(e) => setSf({ ...sf, email: e.target.value })} className={inp} />
            <input required minLength={8} placeholder="Password (min 8)" value={sf.password} onChange={(e) => setSf({ ...sf, password: e.target.value })} className={inp} />
            <select value={sf.role} onChange={(e) => setSf({ ...sf, role: e.target.value })} className={inp}>
              <option value="cashier">Cashier</option>
              <option value="stock_manager">Stock Manager</option>
            </select>
            <button className="btn bg-emerald text-white">Create</button>
          </form>}

          <ul className="mt-4 divide-y divide-slate-100">
            {people.length === 0 && <li className="py-2 text-slate-400">No staff in this branch yet.</li>}
            {people.map((s) => <li key={s._id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-48 flex-1">
                <b>{s.name}</b>
                <div className="text-sm text-slate-500">{s.email}</div>
              </div>
              <span className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold">{roleLabel[s.role]}</span>
              <button onClick={() => startEditStaff(s)} className="btn bg-slate-100 py-1.5 text-sm">Edit</button>
              <button onClick={() => toggle(s)} className={`btn py-1.5 text-sm ${s.active ? "bg-emerald/15 text-emerald-dark" : "bg-red-100 text-red-700"}`}>
                {s.active ? "Active" : "Disabled"}
              </button>
            </li>)}
          </ul>
        </div>}
      </section>;
    })}

    {isOwner && <section className="rounded-lg bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Products</h2>
          <p className="text-sm text-slate-500">Your catalog. Stock starts at 0 per branch — move stock in via transfers.</p>
        </div>
        <button onClick={() => setAddingProduct(!addingProduct)} className="btn bg-amber text-ink hover:brightness-95">
          {addingProduct ? "Cancel" : "+ Add product"}
        </button>
      </div>
      {addingProduct && <div className="mb-4">
        <AddProductForm onDone={() => setAddingProduct(false)} onCancel={() => setAddingProduct(false)} />
      </div>}
      {products.length === 0 ? (
        <p className="text-slate-400">No products yet. Add your first one above.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-2">SKU</th><th>Name</th><th>Category</th><th>Units</th>
              <th className="text-right">Min stock</th><th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p._id} className="border-t border-slate-100">
                <td className="py-2 font-mono text-xs">{p.sku}</td>
                <td>{p.name}</td>
                <td>{p.category}</td>
                <td className="text-xs text-slate-500">{p.uoms.map((u) => `${u.u} @ ${u.price.toLocaleString()}`).join(" · ")}</td>
                <td className="text-right">{p.minStock}</td>
                <td className="pl-3 text-right">
                  <button onClick={() => setEditingProduct(p)} className="btn bg-slate-100 py-1.5 text-sm">Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>}

    <section className="overflow-x-auto rounded-lg bg-white p-5">
      <h2 className="mb-2 font-display text-2xl font-bold">What each role can open</h2>
      <table className="w-full text-left">
        <thead className="text-sm text-slate-500">
          <tr><th className="py-2">Page</th>{roles.map((r) => <th key={r} className="text-center">{roleLabel[r]}</th>)}</tr>
        </thead>
        <tbody>
          {pages.map(([path, label]) => (
            <tr key={path} className="border-t border-slate-100">
              <td className="py-2">{label}</td>
              {roles.map((r) => {
                const ok = access[r].includes(path);
                return <td key={r} className={`text-center font-bold ${ok ? "text-emerald-dark" : "text-slate-300"}`}>{ok ? "✓" : "–"}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>

    {editingProduct && (
      <div className="fixed inset-0 z-20 grid place-items-center bg-ink/60 p-4" onClick={() => setEditingProduct(null)}>
        <div className="w-full max-w-xl rounded-lg bg-white p-6" onClick={(e) => e.stopPropagation()}>
          <div className="mb-3 flex justify-between">
            <h2 className="font-display text-2xl font-bold">Edit product</h2>
            <button type="button" onClick={() => setEditingProduct(null)} className="text-slate-400">✕</button>
          </div>
          <AddProductForm
            initial={editingProduct}
            onDone={() => setEditingProduct(null)}
            onCancel={() => setEditingProduct(null)}
          />
        </div>
      </div>
    )}

    {editStaffId && <div className="fixed inset-0 z-20 grid place-items-center bg-ink/60 p-4" onClick={() => setEditStaffId(null)}>
      <form onSubmit={saveStaff} className="w-full max-w-md space-y-3 rounded-lg bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between">
          <h2 className="font-display text-2xl font-bold">Edit staff</h2>
          <button type="button" onClick={() => setEditStaffId(null)} className="text-slate-400">✕</button>
        </div>
        <input required placeholder="Full name" value={esf.name}
          onChange={(e) => setEsf({ ...esf, name: e.target.value })} className={inp} />
        <input required type="email" placeholder="Email" value={esf.email}
          onChange={(e) => setEsf({ ...esf, email: e.target.value })} className={inp} />
        <select value={esf.role} onChange={(e) => setEsf({ ...esf, role: e.target.value as Role })} className={inp}>
          <option value="owner_manager">Owner / Manager</option>
          <option value="cashier">Cashier</option>
          <option value="stock_manager">Stock Manager</option>
        </select>
        {esf.role !== "owner_manager" && (
          <select value={esf.branchId} onChange={(e) => setEsf({ ...esf, branchId: e.target.value })} className={inp} required>
            <option value="">Pick a branch…</option>
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={esf.active} onChange={(e) => setEsf({ ...esf, active: e.target.checked })} />
          Active
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setEditStaffId(null)} className="btn bg-slate-100">Cancel</button>
          <button className="btn bg-emerald text-white">Save changes</button>
        </div>
      </form>
    </div>}

    {confirmDelete && (
      <div className="fixed inset-0 z-30 grid place-items-center bg-ink/60 p-4" onClick={() => setConfirmDelete(null)}>
        <div className="w-full max-w-md space-y-3 rounded-lg bg-white p-6" onClick={(e) => e.stopPropagation()}>
          <h2 className="font-display text-2xl font-bold text-red-700">Delete branch</h2>
          <p className="text-sm text-slate-600">
            Delete <b>{confirmDelete.name}</b> permanently? This cannot be undone.
          </p>
          <div className="rounded-md bg-amber/10 px-3 py-2 text-xs text-amber-dark">
            <b>Before deleting, make sure:</b>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              <li>No stock is at this branch (set to 0 in Inventory)</li>
              <li>No staff are assigned (reassign or deactivate first)</li>
              <li>No open transfers involve this branch</li>
            </ul>
          </div>
          {deleteErr && <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{deleteErr}</p>}
          <div className="flex justify-end gap-2">
            <button onClick={() => setConfirmDelete(null)} className="btn bg-slate-100" disabled={deleteBusy}>Cancel</button>
            <button onClick={doDelete} disabled={deleteBusy} className="btn bg-red-600 text-white hover:bg-red-700 disabled:opacity-60">
              {deleteBusy ? "Deleting…" : "Delete branch"}
            </button>
          </div>
        </div>
      </div>
    )}
  </div>;
}