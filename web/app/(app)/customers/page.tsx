"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { kes } from "@/lib/mock";
import { useAuth } from "@/components/AuthProvider";

type Customer = {
  _id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  creditLimit: number;
  balance: number;
  availableCredit: number;
  active?: boolean;
};
type Txn = {
  _id: string;
  type: "charge" | "payment";
  amount: number;
  ref?: string;
  note?: string;
  saleId?: string;
  createdAt: string;
};

const inp = "h-11 w-full rounded-md border border-slate-300 px-3";

export default function Customers() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner_manager";

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [txnsLoading, setTxnsLoading] = useState(false);
  const [err, setErr] = useState("");

  // Add / edit form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cf, setCf] = useState({ name: "", contactPerson: "", phone: "", email: "", creditLimit: 0 });

  // Payment form
  const [payAmt, setPayAmt] = useState(0);
  const [payNote, setPayNote] = useState("");
  const [payBusy, setPayBusy] = useState(false);

  const load = useCallback(() => {
    api<Customer[]>("/customers")
      .then((c) => setCustomers(Array.isArray(c) ? c : []))
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  // Auto-select first customer
  useEffect(() => {
    if (!sel && customers.length > 0) setSel(customers[0]._id);
  }, [customers, sel]);

  // Load transactions when selection changes
  useEffect(() => {
    if (!sel) { setTxns([]); return; }
    setTxnsLoading(true);
    api<Txn[]>(`/customers/${sel}/transactions`)
      .then((t) => setTxns(Array.isArray(t) ? t : []))
      .catch(() => setTxns([]))
      .finally(() => setTxnsLoading(false));
  }, [sel]);

  const selected = useMemo(
    () => customers.find((c) => c._id === sel) || null,
    [customers, sel],
  );

  const saveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const body = {
      name: cf.name.trim(),
      contactPerson: cf.contactPerson.trim() || undefined,
      phone: cf.phone.trim() || undefined,
      email: cf.email.trim() || undefined,
      creditLimit: cf.creditLimit,
    };
    try {
      if (editingId) await api(`/customers/${editingId}`, { method: "PATCH", body });
      else await api("/customers", { method: "POST", body });
      setShowForm(false);
      setEditingId(null);
      setCf({ name: "", contactPerson: "", phone: "", email: "", creditLimit: 0 });
      load();
    } catch (e: any) { setErr(e.message); }
  };

  const startEdit = (c: Customer) => {
    setEditingId(c._id);
    setCf({
      name: c.name,
      contactPerson: c.contactPerson || "",
      phone: c.phone || "",
      email: c.email || "",
      creditLimit: c.creditLimit,
    });
    setShowForm(true);
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sel || payAmt <= 0) return;
    setPayBusy(true);
    setErr("");
    try {
      await api(`/customers/${sel}/payments`, {
        method: "POST",
        body: { amount: payAmt, note: payNote.trim() || undefined },
      });
      setPayAmt(0);
      setPayNote("");
      load();
      const t = await api<Txn[]>(`/customers/${sel}/transactions`);
      setTxns(Array.isArray(t) ? t : []);
    } catch (e: any) { setErr(e.message); }
    setPayBusy(false);
  };

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl font-bold">Contractors &amp; credit</h1>
        <p className="text-slate-500">Trade accounts, balances and statements.</p>
      </div>
      {isOwner && (
        <button
          onClick={() => {
            setEditingId(null);
            setCf({ name: "", contactPerson: "", phone: "", email: "", creditLimit: 0 });
            setShowForm(!showForm);
          }}
          className="btn bg-amber text-ink hover:brightness-95"
        >
          {showForm && !editingId ? "Cancel" : "+ Add customer"}
        </button>
      )}
    </div>

    {err && <p className="rounded-md bg-red-50 px-4 py-2 font-medium text-red-700">{err}</p>}

    {showForm && (
      <form onSubmit={saveCustomer} className="grid gap-3 rounded-lg bg-white p-5 sm:grid-cols-5">
        <input required placeholder="Customer name" value={cf.name}
          onChange={(e) => setCf({ ...cf, name: e.target.value })} className={inp + " sm:col-span-2"} />
        <input placeholder="Contact person" value={cf.contactPerson}
          onChange={(e) => setCf({ ...cf, contactPerson: e.target.value })} className={inp} />
        <input placeholder="Phone" value={cf.phone}
          onChange={(e) => setCf({ ...cf, phone: e.target.value })} className={inp} />
        <input type="email" placeholder="Email" value={cf.email}
          onChange={(e) => setCf({ ...cf, email: e.target.value })} className={inp} />
        <label className="block text-sm font-medium sm:col-span-2">Credit limit (KES)
          <input type="number" min={0} value={cf.creditLimit}
            onChange={(e) => setCf({ ...cf, creditLimit: +e.target.value })}
            className={inp + " mt-1"} />
        </label>
        <div className="flex items-end gap-2 sm:col-span-3">
          <button className="btn bg-emerald text-white">
            {editingId ? "Save changes" : "Add customer"}
          </button>
          <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="btn bg-slate-100">
            Cancel
          </button>
        </div>
      </form>
    )}

    {customers.length === 0 ? (
      <div className="rounded-lg bg-white p-10 text-center text-slate-500">
        No customers yet.{isOwner ? " Click + Add customer to create your first account." : ""}
      </div>
    ) : (
      <div className="grid gap-5 lg:grid-cols-5">
        {/* LEFT: customer list */}
        <div className="space-y-3 lg:col-span-2">
          {customers.map((c) => {
            const pct = c.creditLimit > 0 ? Math.max(0, Math.min(100, (c.balance / c.creditLimit) * 100)) : 0;
            const tone = pct > 80 ? "bg-red-500" : pct > 50 ? "bg-amber" : "bg-emerald";
            return (
              <button
                key={c._id}
                onClick={() => setSel(c._id)}
                className={`w-full rounded-lg border-2 bg-white p-4 text-left transition ${
                  sel === c._id ? "border-amber" : "border-transparent hover:border-slate-200"
                } ${c.active === false ? "opacity-60" : ""}`}
              >
                <div className="flex justify-between gap-2">
                  <b className="truncate">{c.name}</b>
                  <span className={`shrink-0 font-display text-xl font-bold ${pct > 80 ? "text-red-600" : ""}`}>
                    {kes(c.balance)}
                  </span>
                </div>
                <div className="text-sm text-slate-500">Limit {kes(c.creditLimit)}</div>
                <div className="mt-2 h-2 rounded bg-slate-100">
                  <div className={`h-2 rounded ${tone}`} style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>

        {/* RIGHT: statement */}
        <section className="rounded-lg bg-white p-5 lg:col-span-3">
          {!selected ? (
            <p className="text-slate-400">Pick a customer to see their statement.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold">Statement: {selected.name}</h2>
                  <p className="text-sm text-slate-500">
                    {[selected.contactPerson, selected.phone].filter(Boolean).join(" · ") || "No contact info"}
                    {" · "}available credit {kes(selected.availableCredit)}
                  </p>
                </div>
                {isOwner && (
                  <button onClick={() => startEdit(selected)} className="btn bg-slate-100 py-2 text-sm">
                    Edit customer
                  </button>
                )}
              </div>

              {txnsLoading ? (
                <p className="mt-3 text-slate-400">Loading…</p>
              ) : txns.length === 0 ? (
                <p className="mt-3 text-slate-400">No transactions yet.</p>
              ) : (
                <table className="mt-3 w-full text-left text-sm">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-2">Date</th>
                      <th>Type</th>
                      <th>Ref</th>
                      <th>Details</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txns.map((t) => (
                      <tr key={t._id} className="border-t border-slate-100">
                        <td className="whitespace-nowrap py-2 text-xs text-slate-600">
                          {new Date(t.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${
                            t.type === "charge"
                              ? "bg-amber/20 text-amber-dark"
                              : "bg-emerald/15 text-emerald-dark"
                          }`}>
                            {t.type === "charge" ? "Charge" : "Payment"}
                          </span>
                        </td>
                        <td className="font-mono text-xs">{t.ref || "—"}</td>
                        <td className="text-xs text-slate-500">
                          {t.note || (t.type === "charge" ? "Sale on credit" : "Payment received")}
                        </td>
                        <td className={`text-right font-semibold ${t.type === "payment" ? "text-emerald-dark" : ""}`}>
                          {t.type === "payment" ? "−" : ""}{kes(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="mt-3 flex justify-between border-t-2 border-ink pt-3 font-display text-2xl font-bold">
                <span>Balance due</span>
                <span>{kes(selected.balance)}</span>
              </div>

              {isOwner && (
                <form onSubmit={recordPayment} className="mt-4 flex flex-wrap gap-2">
                  <input type="number" min="0" step="0.01" value={payAmt || ""}
                    placeholder="Payment amount"
                    onChange={(e) => setPayAmt(+e.target.value)}
                    className="h-11 flex-1 rounded-md border border-slate-300 px-3" />
                  <input type="text" value={payNote} placeholder="Note (optional)"
                    onChange={(e) => setPayNote(e.target.value)}
                    className="h-11 flex-1 rounded-md border border-slate-300 px-3" />
                  <button disabled={payBusy || payAmt <= 0}
                    className="btn bg-emerald text-white disabled:opacity-50">
                    {payBusy ? "Saving…" : "Record payment"}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    )}
  </div>;
}