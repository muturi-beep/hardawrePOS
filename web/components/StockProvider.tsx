"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type TransferStatus = "pending" | "in_transit" | "received";
export type Transfer = {
  _id: string;
  productId: string;
  fromBranchId: string;
  toBranchId: string;
  qty: number;
  status: TransferStatus;
  requestedBy: string;
  createdAt: string;
  dispatchedAt?: string;
  receivedAt?: string;
};
export type StockLoss = {
  _id: string;
  branchId: string;
  productId: string;
  qty: number;
  reason: string;
  note?: string;
  recordedBy: string;
  createdAt: string;
};

type C = {
  transfers: Transfer[];
  losses: StockLoss[];
  loaded: boolean;
  reload: () => Promise<void>;
  request: (dto: { productId: string; fromBranchId: string; toBranchId: string; qty: number }) => Promise<void>;
  advance: (id: string) => Promise<void>;
  writeOff: (dto: { productId: string; branchId: string; qty: number; reason: string; note?: string }) => Promise<void>;
};
const Ctx = createContext<C>({
  transfers: [],
  losses: [],
  loaded: false,
  reload: async () => {},
  request: async () => {},
  advance: async () => {},
  writeOff: async () => {},
});
export const useStock = () => useContext(Ctx);

export function StockProvider({ children }: { children: React.ReactNode }) {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [losses, setLosses] = useState<StockLoss[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    let hasToken = false;
    try { hasToken = !!localStorage.getItem("hwpos_token"); } catch {}
    if (!hasToken) { setLoaded(true); return; }
    try {
      const [t, l] = await Promise.all([
        api<Transfer[]>("/transfers").catch(() => [] as Transfer[]),
        api<StockLoss[]>("/losses").catch(() => [] as StockLoss[]),
      ]);
      setTransfers(Array.isArray(t) ? t : []);
      setLosses(Array.isArray(l) ? l : []);
    } catch {
      setTransfers([]);
      setLosses([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const request = async (dto: any) => {
    await api("/transfers", { method: "POST", body: dto });
    await reload();
  };
  const advance = async (id: string) => {
    await api(`/transfers/${id}/advance`, { method: "PATCH" });
    await reload();
  };
  const writeOff = async (dto: any) => {
    await api("/losses", { method: "POST", body: dto });
    await reload();
  };

  return (
    <Ctx.Provider value={{ transfers, losses, loaded, reload, request, advance, writeOff }}>
      {children}
    </Ctx.Provider>
  );
}