"use client";
import { useState } from "react";
import { Phone } from "lucide-react";
import { api } from "@/lib/api";
import { useSubscription } from "@/components/SubscriptionProvider";
import { kes } from "@/lib/mock";

export default function Subscription() {
  const { status, reload, loaded } = useSubscription();
  const [showConfirm, setShowConfirm] = useState(false);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  if (!loaded || !status) {
    return <div className="mx-auto max-w-3xl p-10 text-center text-slate-500">Loading…</div>;
  }

  const openConfirm = () => {
    setAmount(status.planPrice);
    setNote("");
    setErr("");
    setShowConfirm(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/subscription/confirm-payment", {
        method: "POST",
        body: { amount, note: note.trim() || undefined },
      });
      await reload();
      setShowConfirm(false);
      setMsg("Payment recorded — subscription active.");
      setTimeout(() => setMsg(""), 3000);
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const statusTone =
    status.status === "active" ? "bg-emerald/15 text-emerald-dark"
    : status.status === "trial" ? "bg-slate-100 text-slate-700"
    : status.status === "grace" ? "bg-amber/20 text-amber-dark"
    : "bg-red-100 text-red-700";

  const statusLabel =
    status.status === "active" ? "Active"
    : status.status === "trial" ? "Free trial"
    : status.status === "grace" ? "Payment due"
    : "Expired";

  const planLabel =
    status.plan === "tier_2000" ? "Starter"
    : status.plan === "tier_5000" ? "Small business"
    : status.plan === "tier_10000" ? "Growing business"
    : "Enterprise";

  const planRange =
    status.plan === "tier_2000" ? "Up to 2 branches"
    : status.plan === "tier_5000" ? "Up to 5 branches"
    : status.plan === "tier_10000" ? "Up to 10 branches"
    : "11+ branches";

  return <div className="mx-auto max-w-4xl space-y-6">
    <div>
      <h1 className="font-display text-4xl font-bold">Subscription</h1>
      <p className="text-slate-500">Manage your monthly subscription and billing.</p>
    </div>

    {msg && <p className="rounded-md bg-emerald/15 px-4 py-2 font-medium text-emerald-dark">{msg}</p>}

    <section className="rounded-lg bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm text-slate-500">Current status</div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${statusTone}`}>
              {statusLabel}
            </span>
            {(status.status === "trial" || status.status === "active") && (
              <span className="text-sm text-slate-500">
                {status.daysRemaining} {status.daysRemaining === 1 ? "day" : "days"} remaining
              </span>
            )}
            {status.status === "grace" && (
              <span className="text-sm font-semibold text-amber-dark">
                {status.graceDaysRemaining} {status.graceDaysRemaining === 1 ? "day" : "days"} before read-only
              </span>
            )}
          </div>
        </div>
        {!status.requiresContact && status.status !== "active" && (
          <button onClick={openConfirm} className="btn bg-amber text-ink hover:brightness-95">
            {status.status === "trial" ? "Prepay next cycle" : "Renew subscription"}
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <div className="text-sm text-slate-500">Plan</div>
          <div className="font-display text-2xl font-bold">{planLabel}</div>
          <div className="text-sm text-slate-500">
            {status.branchCount} branch{status.branchCount === 1 ? "" : "es"}
          </div>
        </div>
        <div>
          <div className="text-sm text-slate-500">Monthly fee</div>
          <div className="font-display text-2xl font-bold">
            {status.requiresContact ? "Call us" : kes(status.planPrice)}
          </div>
          <div className="text-xs text-slate-500">{planRange}</div>
        </div>
        <div>
          <div className="text-sm text-slate-500">Next payment date</div>
          <div className="font-display text-2xl font-bold">
            {new Date(status.nextPaymentDate).toLocaleDateString()}
          </div>
          <div className="text-xs text-slate-500">
            {status.paidThrough
              ? `Paid through ${new Date(status.paidThrough).toLocaleDateString()}`
              : `Trial ends ${new Date(status.trialEndsAt).toLocaleDateString()}`}
          </div>
        </div>
      </div>
    </section>

    {status.requiresContact && (
      <section className="rounded-lg bg-ink p-6 text-white">
        <h2 className="font-display text-2xl font-bold text-amber">Enterprise plan — 11+ branches</h2>
        <p className="mt-2 text-slate-300">
          You&apos;ve crossed into our Enterprise tier. Call us to arrange a custom plan for {status.branchCount} branches.
        </p>
        <div className="mt-4 flex items-center gap-3">
          <Phone size={20} className="text-amber" />
          <a href="tel:+254792705999" className="font-display text-3xl font-bold text-amber">
            0792 705 999
          </a>
        </div>
      </section>
    )}

    {status.lastPaymentAt && (
      <section className="rounded-lg bg-white p-5">
        <h2 className="mb-2 font-display text-2xl font-bold">Last payment</h2>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <div><span className="text-slate-500">Date:</span> <b>{new Date(status.lastPaymentAt).toLocaleString()}</b></div>
          <div><span className="text-slate-500">Amount:</span> <b>{kes(status.lastPaymentAmount)}</b></div>
          {status.lastPaymentNote && (
            <div className="sm:col-span-2">
              <span className="text-slate-500">Note:</span> <b>{status.lastPaymentNote}</b>
            </div>
          )}
        </div>
      </section>
    )}

    <section className="rounded-lg bg-white p-5">
      <h2 className="mb-3 font-display text-2xl font-bold">Pricing</h2>
      <table className="w-full text-left text-sm">
        <thead className="text-slate-500">
          <tr>
            <th className="py-2">Branches</th>
            <th>Monthly</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {([
            ["1-2", 2000, "tier_2000"],
            ["3-5", 5000, "tier_5000"],
            ["6-10", 10000, "tier_10000"],
            ["11+", null, "enterprise"],
          ] as const).map(([label, price, planKey]) => {
            const active = status.plan === planKey;
            return (
              <tr key={planKey} className={`border-t border-slate-100 ${active ? "bg-amber/10" : ""}`}>
                <td className="py-2 font-semibold">{label}</td>
                <td>{price ? kes(price) : "Call 0792 705 999"}</td>
                <td className="text-right">
                  {active && (
                    <span className="rounded bg-amber/20 px-2 py-0.5 text-xs font-semibold text-amber-dark">
                      Current
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">
        Billing runs 30 days from your signup anniversary. Branch count changes bill at the higher rate from the <b>next</b> cycle.
      </p>
    </section>

    {showConfirm && (
      <div className="fixed inset-0 z-20 grid place-items-center bg-ink/60 p-4" onClick={() => setShowConfirm(false)}>
        <form onSubmit={submit} className="w-full max-w-md space-y-3 rounded-lg bg-white p-6" onClick={(e) => e.stopPropagation()}>
          <div>
            <h2 className="font-display text-2xl font-bold">Confirm payment</h2>
            <p className="text-sm text-slate-500">
              Mark a payment you&apos;ve already made. Our staff will verify on our end.
            </p>
          </div>
          <label className="block text-sm font-medium">Amount (KES)
            <input type="number" min={status.planPrice} required autoFocus value={amount}
              onChange={(e) => setAmount(+e.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-slate-300 px-3" />
            <span className="mt-1 block text-xs text-slate-500">
              Minimum {kes(status.planPrice)} — one month per unit
            </span>
          </label>
          <label className="block text-sm font-medium">Reference / note
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. M-Pesa QWE123"
              className="mt-1 h-11 w-full rounded-md border border-slate-300 px-3" />
          </label>
          {err && <p className="text-sm font-medium text-red-600">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowConfirm(false)} className="btn bg-slate-100">Cancel</button>
            <button disabled={busy} className="btn bg-emerald text-white disabled:opacity-60">
              {busy ? "Saving…" : "Confirm payment"}
            </button>
          </div>
        </form>
      </div>
    )}
  </div>;
}