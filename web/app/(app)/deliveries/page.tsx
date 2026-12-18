"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useProducts } from "@/components/ProductsProvider";
import { useBranch } from "@/components/BranchProvider";
import { useAuth } from "@/components/AuthProvider";

type DeliveryItem = { productId: string; qty: number };
type Delivery = {
  _id: string;
  gatePassNo: string;
  customer: string;
  destination?: string;
  vehicle?: string;
  driver?: string;
  branchId: string;
  items: DeliveryItem[];
  notes?: string;
  recordedBy?: string;
  createdAt: string;
};

const sel = "mt-1 h-11 w-full rounded-md border border-slate-300 px-3";

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Deliveries() {
  const { products } = useProducts();
  const { branches } = useBranch();
  const { user } = useAuth();

  const isOwner = user?.role === "owner_manager";
  const myBranchId = user?.branchIds?.[0] || "";
  const branchOptions = isOwner
    ? branches
    : branches.filter((b) => myBranchId && b._id === myBranchId);

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [gatePassNo, setGatePassNo] = useState("");
  const [customer, setCustomer] = useState("");
  const [destination, setDestination] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [driver, setDriver] = useState("");
  const [bid, setBid] = useState("");
  const [notes, setNotes] = useState("");
  const [when, setWhen] = useState(() => toLocalInput(new Date()));
  const [items, setItems] = useState<DeliveryItem[]>([{ productId: "", qty: 1 }]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api<Delivery[]>("/deliveries");
      setDeliveries(Array.isArray(d) ? d : []);
    } catch (e: any) {
      setErr(e.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Pre-fill branch for non-owners (they can't pick another anyway)
  useEffect(() => {
    if (!isOwner && myBranchId && bid !== myBranchId) setBid(myBranchId);
  }, [isOwner, myBranchId, bid]);

  const effBid = isOwner ? (bid || branchOptions[0]?._id || "") : (myBranchId || "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!gatePassNo.trim() || !customer.trim()) {
      setErr("Gate pass number and customer are required.");
      return;
    }
    if (!effBid) {
      setErr(isOwner ? "Pick a branch." : "Your account has no branch assigned.");
      return;
    }
    const cleaned = items.filter((it) => it.productId && it.qty > 0);
    if (cleaned.length === 0) {
      setErr("Add at least one item with a quantity.");
      return;
    }

    setBusy(true);
    try {
      await api("/deliveries", {
        method: "POST",
        body: {
          branchId: effBid,
          gatePassNo: gatePassNo.trim(),
          customer: customer.trim(),
          destination: destination.trim() || undefined,
          vehicle: vehicle.trim() || undefined,
          driver: driver.trim() || undefined,
          notes: notes.trim() || undefined,
          items: cleaned.map((it) => ({ productId: it.productId, qty: it.qty })),
        },
      });
      setGatePassNo("");
      setCustomer("");
      setDestination("");
      setVehicle("");
      setDriver("");
      setNotes("");
      setItems([{ productId: "", qty: 1 }]);
      setWhen(toLocalInput(new Date()));
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const productName = (id: string) => products.find((p) => p._id === id)?.name ?? id.slice(-6);
  const branchName = (id: string) => branches.find((b) => b._id === id)?.name ?? "—";

  return <div className="mx-auto max-w-5xl space-y-5">
    <div>
      <h1 className="font-display text-4xl font-bold">Deliveries &amp; gate pass</h1>
      <p className="text-slate-500">Log goods leaving the yard so gate pass records stay accurate.</p>
    </div>

    <form onSubmit={submit} className="grid gap-4 rounded-lg bg-white p-5 sm:grid-cols-5">
      <label className="text-sm font-medium sm:col-span-2">Gate pass no
        <input required value={gatePassNo} onChange={(e) => setGatePassNo(e.target.value)}
          placeholder="GP-0001" className={sel} />
      </label>
      <label className="text-sm font-medium sm:col-span-3">Date &amp; time
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={sel} />
      </label>

      <label className="text-sm font-medium sm:col-span-2">Customer
        <input required value={customer} onChange={(e) => setCustomer(e.target.value)}
          placeholder="e.g. Kamau Builders" className={sel} />
      </label>
      <label className="text-sm font-medium sm:col-span-3">Destination / site
        <input value={destination} onChange={(e) => setDestination(e.target.value)}
          placeholder="Ruiru, Plot 44" className={sel} />
      </label>

      <label className="text-sm font-medium">Vehicle
        <input value={vehicle} onChange={(e) => setVehicle(e.target.value)}
          placeholder="KDG 482T" className={sel} />
      </label>
      <label className="text-sm font-medium">Driver
        <input value={driver} onChange={(e) => setDriver(e.target.value)}
          placeholder="Driver name" className={sel} />
      </label>
      <label className="text-sm font-medium sm:col-span-3">Origin branch
        <select className={sel} value={effBid} onChange={(e) => setBid(e.target.value)} disabled={!isOwner}>
          {branchOptions.length === 0 && <option value="">No branches available</option>}
          {branchOptions.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
        </select>
        {!isOwner && <span className="mt-1 block text-xs font-normal text-slate-500">
          Locked to your assigned branch.
        </span>}
      </label>

      <div className="sm:col-span-5">
        <div className="mb-1 text-sm font-medium">Items</div>
        <div className="space-y-2">
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-12 gap-2">
              <select className={sel + " col-span-8"} value={it.productId}
                onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, productId: e.target.value } : x))}>
                <option value="">Pick a product…</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
              <input type="number" min="0.5" step="0.5" className={sel + " col-span-3"} value={it.qty}
                onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, qty: +e.target.value } : x))} />
              {items.length > 1 && (
                <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))}
                  className="btn col-span-1 bg-slate-200 py-2 text-sm">×</button>
              )}
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems([...items, { productId: "", qty: 1 }])}
          className="btn mt-2 bg-slate-100 py-1.5 text-sm">+ Add line</button>
      </div>

      <label className="text-sm font-medium sm:col-span-5">Notes
        <input value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional" className={sel} />
      </label>

      <div className="flex items-center gap-3 sm:col-span-5">
        <button disabled={busy} className="btn bg-amber text-ink hover:brightness-95 disabled:opacity-60">
          {busy ? "Saving…" : "Log delivery"}
        </button>
        {err && <span className="font-medium text-red-600">{err}</span>}
      </div>
    </form>

    <div className="rounded-lg bg-white p-5">
      <h2 className="mb-2 font-display text-2xl font-bold">Deliveries &amp; gate pass</h2>
      {loading ? (
        <p className="text-slate-400">Loading…</p>
      ) : deliveries.length === 0 ? (
        <p className="text-slate-400">Nothing logged yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {deliveries.map((d) => (
            <li key={d._id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                <b>{d.gatePassNo}</b> · {d.customer}
                {d.destination && <> → {d.destination}</>}
                <span className="text-slate-500"> · {branchName(d.branchId)}</span>
                {d.items.map((it, i) => (
                  <span key={i} className="text-slate-500"> · {it.qty} × {productName(it.productId)}</span>
                ))}
                {d.vehicle && <span className="text-slate-500"> · {d.vehicle}</span>}
                {d.driver && <span className="text-slate-500"> · {d.driver}</span>}
                {d.notes && <span className="text-slate-500"> · {d.notes}</span>}
              </span>
              <span className="text-slate-500">{new Date(d.createdAt).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>;
}