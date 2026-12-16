"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Product } from "@/lib/products";

type C = {
  products: Product[];
  loaded: boolean;
  reload: () => Promise<void>;
  create: (d: any) => Promise<Product>;
  update: (id: string, d: any) => Promise<Product>;
};
const Ctx = createContext<C>({
  products: [],
  loaded: false,
  reload: async () => {},
  create: async () => ({} as Product),
  update: async () => ({} as Product),
});
export const useProducts = () => useContext(Ctx);

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    // Skip the fetch if there's no token — avoids 401 noise on /login if this
    // provider ever gets mounted before auth.
    let hasToken = false;
    try { hasToken = !!localStorage.getItem("hwpos_token"); } catch {}
    if (!hasToken) { setLoaded(true); return; }
    try {
      const res = await api<Product[]>("/products");
      // Defensive: only accept an array. If the API ever returns an error object
      // we don't want `.map` to crash every page that consumes `products`.
      setProducts(Array.isArray(res) ? res : []);
    } catch {
      setProducts([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const create = async (d: any) => {
    const p = await api<Product>("/products", { method: "POST", body: d });
    await reload();
    return p;
  };
  const update = async (id: string, d: any) => {
    const p = await api<Product>(`/products/${id}`, { method: "PATCH", body: d });
    await reload();
    return p;
  };

  return (
    <Ctx.Provider value={{ products, loaded, reload, create, update }}>
      {children}
    </Ctx.Provider>
  );
}