"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type Branch = { _id: string; name: string; code: string; location?: string; phone?: string };
type C = { branch: string; setBranch: (b: string) => void; branches: Branch[]; loaded: boolean; reload: () => Promise<void> };
const Ctx = createContext<C>({ branch: "all", setBranch: () => {}, branches: [], loaded: false, reload: async () => {} });
export const useBranch = () => useContext(Ctx);

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const [branch, setBranch] = useState("all");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    try { setBranches(await api<Branch[]>("/branches")); } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Auto-heal: if the currently-selected branch was deleted (or never existed),
  // fall back to "All Branches" so Topbar / dashboard don't stay stuck on a ghost ID.
  useEffect(() => {
    if (loaded && branch !== "all" && !branches.find((b) => b._id === branch)) {
      setBranch("all");
    }
  }, [loaded, branch, branches]);

  return <Ctx.Provider value={{ branch, setBranch, branches, loaded, reload }}>{children}</Ctx.Provider>;
}