"use client";
import { useEffect, useRef, useState } from "react";
import { Search, Minus, Plus, Trash2, PauseCircle, User, X } from "lucide-react";
import { cats, type Product } from "@/lib/products";
import { kes } from "@/lib/mock";
import { api } from "@/lib/api";
import { useProducts } from "@/components/ProductsProvider";
import { useBranch } from "@/components/BranchProvider";
import { useSubscription } from "@/components/SubscriptionProvider";

type Line = { p: Product; uom: number; qty: number; disc: number };
type Customer = {
  _id: string;
  name: string;
  phone?: string;
  creditLimit: number;
  balance: number;
  availableCredit: number;
  active?: boolean;
};

export default function POS() {
  const { products, reload: reloadProducts } = useProducts();
  const { branch, branches } = useBranch();
  const { canWrite } = useSubscription();

  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [held, setHeld] = useState<Line[][]>([]);
  const [mode, setMode] = useState<"quick" | "contractor">("quick");
  const [paying, setPaying] = useState(false);
  const [pay, setPay] = useState({ cash: 0, mobile: 0, card: 0, credit: 0 });
  const [msg, setMsg] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState("");

  const search = useRef<HTMLInputElement>(null);
  const customer = useRef<HTMLSelectElement>(null);

  const canSell = branch !== "all" && branches.length > 0 && canWrite;

  const loadCustomers = () => {
    api<Customer[]>("/customers")
      .then((c) => setCustomers(Array.isArray(c) ? c.filter((x) => x.active !== false) : []))
      .catch(() => setCustomers([]));
  };
  useEffect(() => { loadCustomers(); }, []);

  const customerRecord: Customer | null = customerId ? (customers.find((c) => c._id === customerId) ?? null) : null;

  const stockOf = (p: Product) => branch === "all"
    ? Object.values(p.stockByBranch).reduce((s, n) => s + n, 0)
    : (p.stockByBranch[branch] ?? 0);

  const shown = products.filter((p) =>
    p.active !== false &&
    (cat === "All" || p.category === cat) &&
    (p.name + p.sku).toLowerCase().includes(q.toLowerCase()),
  );

  const lineTotal = (l: Line) => l.p.uoms[l.uom].price * l.qty * (1 - l.disc / 100);
  const total = cart.reduce((s, l) => s + lineTotal(l), 0);
  const paid = pay.cash + pay.mobile + pay.card + pay.credit;
  const balance = total - paid;

  const creditBlocked = pay.credit > 0 && !customerId;
  const creditExceeded = pay.credit > 0 && customerRecord !== null && pay.credit > customerRecord.availableCredit;
  const canConfirm = balance <= 0 && canSell && !creditBlocked && !creditExceeded;

  const add = (p: Product) => setCart((c) =>
    c.some((l) => l.p._id === p._id)
      ? c.map((l) => l.p._id === p._id ? { ...l, qty: l.qty + 1 } : l)
      : [...c, { p, uom: 0, qty: 1, disc: 0 }],
  );
  const edit = (i: number, patch: Partial<Line>) =>
    setCart((c) => c.map((l, j) => j === i ? { ...l, ...patch } : l));
  const hold = () => { if (!cart.length) return; setHeld((h) => [...h, cart]); setCart([]); };
  const recall = () => {
    const last = held[held.length - 1]; if (!last) return;
    setCart(last); setHeld((h) => h.slice(0, -1));
  };

  const complete = async () => {
    if (!canSell || balance > 0 || creditBlocked || creditExceeded) return;
    setPaying(false);
    try {
      await api("/sales", {
        method: "POST",
        body: {
          branchId: branch,
          items: cart.map((l) => ({
            productId: l.p._id,
            uomIndex: l.uom,
            qty: l.qty,
            disc: l.disc,
          })),
          payments: { cash: pay.cash, mobile: pay.mobile, card: pay.card, credit: pay.credit },
          customerId: customerId || undefined,
        },
      });
      await reloadProducts();
      loadCustomers();
      setCart([]);
      setPay({ cash: 0, mobile: 0, card: 0, credit: 0 });
      setCustomerId("");
      setMsg("Sale completed");
      setTimeout(() => setMsg(""), 2500);
    } catch (e: any) {
      setMsg(`Error: ${e.message}`);
      setTimeout(() => setMsg(""), 4000);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") { e.preventDefault(); search.current?.focus(); }
      if (e.key === "F4") { e.preventDefault(); customer.current?.focus(); }
      if (e.key === "F8") { e.preventDefault(); hold(); }
      if (e.key === "F12") { e.preventDefault(); if (cart.length && canSell) setPaying(true); }
      if (e.key === "Escape") setPaying(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return <div className="grid h-[calc(100vh-7.5rem)] gap-5 lg:grid-cols-5">
    <section className="flex min-h-0 flex-col lg:col-span-3">
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input ref={search} value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Scan barcode or type item name"
          className="h-12 w-full rounded-md border-2 border-ink bg-white pl-10 pr-12 text-lg" />
        <span className="kbd absolute right-3 top-1/2 -translate-y-1/2">F2</span>
      </div>
      <div className="my-3 flex gap-2 overflow-x-auto">
        {cats.map((c) =>
          <button key={c} onClick={() => setCat(c)}
            className={`btn shrink-0 py-2 ${cat === c ? "bg-ink text-white" : "bg-white text-ink"}`}>{c}</button>)}
      </div>

      {!canSell && (
        <p className={`mb-3 rounded-md px-3 py-2 text-sm font-medium ${
          !canWrite ? "bg-red-100 text-red-700" : "bg-amber/15 text-amber-dark"
        }`}>
          {!canWrite
            ? "Subscription expired — sales are disabled. Ask the owner to renew."
            : branches.length === 0
              ? "No branches yet. Create one in Settings → Branches & Staff before selling."
              : "Pick a specific branch in the top bar before completing a sale."}
        </p>
      )}

      <div className="grid flex-1 content-start gap-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => {
          const stock = stockOf(p);
          const out = stock === 0;
          const low = stock <= p.minStock;
          return <button key={p._id} disabled={out || !canWrite} onClick={() => add(p)}
            className="rounded-lg border border-slate-200 bg-white p-4 text-left transition hover:border-amber active:scale-[.98] disabled:opacity-50">
            <div className="font-semibold leading-snug">{p.name}</div>
            <div className="mt-2 font-display text-2xl font-bold">
              {kes(p.uoms[0].price)}
              <span className="text-sm font-medium text-slate-500"> /{p.uoms[0].u}</span>
            </div>
            <span className={`mt-2 inline-block rounded px-2 py-0.5 text-xs font-semibold ${
              out ? "bg-red-100 text-red-700"
              : low ? "bg-amber/20 text-amber-dark"
              : "bg-emerald/15 text-emerald-dark"
            }`}>
              {out ? "Out of stock" : low ? `Low stock · ${stock}` : `In stock · ${stock}`}
            </span>
          </button>;
        })}
      </div>
    </section>

    <section className="flex min-h-0 flex-col rounded-lg bg-white lg:col-span-2">
      <div className="flex gap-2 border-b border-slate-200 p-3">
        {(["quick", "contractor"] as const).map((m) =>
          <button key={m} onClick={() => setMode(m)}
            className={`btn flex-1 py-2 ${mode === m ? "bg-ink text-white" : "bg-slate-100"}`}>
            {m === "quick" ? "Quick counter" : "Contractor / quote"}
          </button>)}
      </div>

      <div className="m-3 mb-0">
        <div className="mb-1 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Customer
          </label>
          <span className="kbd">F4</span>
        </div>
        <div className="relative">
          <User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <select ref={customer} value={customerId} onChange={(e) => setCustomerId(e.target.value)}
            className="h-10 w-full rounded-md border border-slate-300 pl-9 pr-3">
            <option value="">Walk-in customer (no account)</option>
            {customers.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} · bal {kes(c.balance)} / {kes(c.creditLimit)}
              </option>
            ))}
          </select>
        </div>
        {customerRecord && (
          <p className="mt-1 text-xs text-slate-500">
            Balance {kes(customerRecord.balance)} · Available {kes(customerRecord.availableCredit)}
          </p>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {cart.length === 0 && <p className="mt-10 text-center text-slate-400">Cart is empty. Tap an item to add it.</p>}
        {cart.map((l, i) =>
          <div key={l.p._id} className="rounded-md border border-slate-200 p-3">
            <div className="flex justify-between gap-2">
              <b className="leading-snug">{l.p.name}</b>
              <button aria-label="Remove" onClick={() => setCart((c) => c.filter((_, j) => j !== i))}>
                <Trash2 size={17} className="text-slate-400 hover:text-red-600" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-md border border-slate-300">
                <button className="p-2" aria-label="Less" onClick={() => edit(i, { qty: Math.max(0.5, l.qty - 1) })}><Minus size={16} /></button>
                <input type="number" step="0.5" min="0" value={l.qty}
                  onChange={(e) => edit(i, { qty: +e.target.value })}
                  className="w-16 text-center font-semibold" />
                <button className="p-2" aria-label="More" onClick={() => edit(i, { qty: l.qty + 1 })}><Plus size={16} /></button>
              </div>
              <select value={l.uom} onChange={(e) => edit(i, { uom: +e.target.value })}
                className="h-10 rounded-md border border-slate-300 px-2">
                {l.p.uoms.map((u, k) =>
                  <option key={u.u} value={k}>{u.u} · {kes(u.price)}</option>)}
              </select>
              <label className="flex items-center gap-1 text-sm text-slate-500">Disc
                <input type="number" min="0" max="100" value={l.disc}
                  onChange={(e) => edit(i, { disc: +e.target.value })}
                  className="h-10 w-14 rounded-md border border-slate-300 text-center" />%
              </label>
              <b className="ml-auto font-display text-xl">{kes(lineTotal(l))}</b>
            </div>
          </div>)}
      </div>

      <div className="space-y-3 border-t border-slate-200 p-4">
        <div className="flex items-end justify-between">
          <span className="text-slate-500">Total</span>
          <span className="font-display text-4xl font-bold">{kes(total)}</span>
        </div>
        {mode === "contractor" && <div className="grid grid-cols-2 gap-2">
          <button className="btn bg-slate-100">Save proforma</button>
          <button className="btn bg-slate-100">Create LPO</button>
        </div>}
        <div className="grid grid-cols-3 gap-2">
          <button onClick={hold} className="btn col-span-1 bg-slate-100">
            <PauseCircle size={18} />Hold <span className="kbd">F8</span>
          </button>
          <button onClick={recall} disabled={!held.length} className="btn bg-slate-100 disabled:opacity-40">
            Recall ({held.length})
          </button>
          <button onClick={() => setCart([])} className="btn bg-slate-100">Clear</button>
        </div>
        <button disabled={!cart.length || !canSell} onClick={() => setPaying(true)}
          className="btn w-full bg-emerald py-4 text-xl text-white hover:bg-emerald-dark disabled:opacity-40">
          Complete sale <span className="kbd">F12</span>
        </button>
      </div>
    </section>

    {paying && <div className="fixed inset-0 z-20 grid place-items-center bg-ink/60 p-4" onClick={() => setPaying(false)}>
      <div className="w-full max-w-md rounded-lg bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between">
          <h2 className="font-display text-3xl font-bold">Payment</h2>
          <button aria-label="Close" onClick={() => setPaying(false)}><X /></button>
        </div>
        {customerRecord && (
          <p className="mt-1 text-sm text-slate-500">
            For <b>{customerRecord.name}</b> · available credit {kes(customerRecord.availableCredit)}
          </p>
        )}
        <div className="my-2 font-display text-4xl font-bold text-emerald-dark">{kes(total)}</div>
        {([["cash", "Cash"], ["mobile", "Mobile money"], ["card", "Card"], ["credit", "Credit account"]] as const)
          .map(([k, l]) =>
            <label key={k} className="mt-2 flex items-center justify-between gap-3 font-medium">{l}
              <input type="number" min="0" value={pay[k] || ""} placeholder="0"
                onChange={(e) => setPay({ ...pay, [k]: +e.target.value })}
                className="h-11 w-40 rounded-md border border-slate-300 px-3 text-right" />
            </label>)}
        <p className={`mt-4 font-semibold ${balance > 0 ? "text-amber-dark" : "text-emerald-dark"}`}>
          {balance > 0 ? `Remaining ${kes(balance)}` : balance < 0 ? `Change ${kes(-balance)}` : "Fully paid"}
        </p>
        {creditBlocked && (
          <p className="mt-2 rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            Credit requires a customer account. Close this, pick a customer above, then re-open.
          </p>
        )}
        {creditExceeded && customerRecord && (
          <p className="mt-2 rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            Credit of {kes(pay.credit)} exceeds available ({kes(customerRecord.availableCredit)}).
          </p>
        )}
        <button disabled={!canConfirm} onClick={complete}
          className="btn mt-3 w-full bg-emerald py-3 text-lg text-white disabled:opacity-40">
          Confirm payment
        </button>
      </div>
    </div>}
    {msg && <div className="fixed bottom-6 right-6 rounded-md bg-ink px-5 py-3 font-semibold text-white">{msg}</div>}
  </div>;
}