"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type SubscriptionStatus = {
  plan: string;
  planPrice: number;
  amountDue: number;
  requiresContact: boolean;
  enterpriseApproved: boolean;
  status: "trial" | "active" | "grace" | "past_due";
  trialEndsAt: string;
  paidThrough: string | null;
  lastPaymentAt: string | null;
  lastPaymentAmount: number;
  lastPaymentNote: string;
  nextPaymentDate: string;
  daysRemaining: number;
  graceEnd: string | null;
  graceDaysRemaining: number;
  branchCount: number;
  currency: string;
};

type Ctx = {
  status: SubscriptionStatus | null;
  loaded: boolean;
  reload: () => Promise<void>;
  canWrite: boolean;
};

const Ctx = createContext<Ctx>({
  status: null,
  loaded: false,
  reload: async () => {},
  canWrite: true,
});
export const useSubscription = () => useContext(Ctx);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    let hasToken = false;
    try { hasToken = !!localStorage.getItem("hwpos_token"); } catch {}
    if (!hasToken) { setLoaded(true); return; }
    try {
      const s = await api<SubscriptionStatus>("/subscription");
      setStatus(s);
    } catch {
      // ignore — keep previous status
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    reload();
    const onFocus = () => reload();
    const onExpired = () => reload(); // triggered by api.ts on 402
    window.addEventListener("focus", onFocus);
    window.addEventListener("subscription-expired", onExpired);
    const interval = setInterval(reload, 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("subscription-expired", onExpired);
      clearInterval(interval);
    };
  }, [reload]);

  const canWrite = !status || status.status !== "past_due";

  return (
    <Ctx.Provider value={{ status, loaded, reload, canWrite }}>
      {children}
    </Ctx.Provider>
  );
}