"use client";
import Link from "next/link";
import { AlertTriangle, Clock, Phone } from "lucide-react";
import { useSubscription } from "./SubscriptionProvider";
import { useAuth } from "./AuthProvider";

export default function SubscriptionBanner() {
  const { status, loaded } = useSubscription();
  const { user } = useAuth();
  if (!loaded || !status) return null;
  if (status.status === "active") return null;

  const isOwner = user?.role === "owner_manager";

  if (status.requiresContact) {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md bg-red-50 px-4 py-2 text-sm font-medium text-red-700">
        <Phone size={16} />
        <span>
          You&apos;ve reached 10 branches. Call <b>0792 705 999</b> to arrange Enterprise pricing.
        </span>
        {isOwner && (
          <Link href="/subscription" className="ml-auto font-semibold text-red-800 hover:underline">
            Subscription details →
          </Link>
        )}
      </div>
    );
  }

  if (status.status === "trial") {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-slate-100 px-4 py-2 text-sm">
        <span className="inline-flex items-center gap-2 text-slate-700">
          <Clock size={16} />
          Free trial · <b>{status.daysRemaining} {status.daysRemaining === 1 ? "day" : "days"}</b> remaining
          {status.planPrice > 0 && (
            <> · After trial: <b>{status.currency} {status.planPrice.toLocaleString()}/mo</b></>
          )}
        </span>
        {isOwner && (
          <Link href="/subscription" className="text-sm font-semibold text-amber-dark hover:underline">
            Subscription details →
          </Link>
        )}
      </div>
    );
  }

  if (status.status === "grace") {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-amber/20 px-4 py-2 text-sm">
        <span className="inline-flex items-center gap-2 font-semibold text-amber-dark">
          <AlertTriangle size={16} />
          Payment due · <b>{status.graceDaysRemaining} {status.graceDaysRemaining === 1 ? "day" : "days"}</b> before read-only
        </span>
        {isOwner && (
          <Link href="/subscription" className="btn bg-amber py-1.5 text-sm text-ink">
            Renew now
          </Link>
        )}
      </div>
    );
  }

  // past_due
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-red-100 px-4 py-2 text-sm font-semibold text-red-800">
      <span className="inline-flex items-center gap-2">
        <AlertTriangle size={16} />
        Subscription expired · read-only mode
      </span>
      {isOwner && (
        <Link href="/subscription" className="btn bg-red-600 py-1.5 text-sm text-white hover:bg-red-700">
          Renew subscription
        </Link>
      )}
    </div>
  );
}