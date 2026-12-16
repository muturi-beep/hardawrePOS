"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { access, home } from "@/lib/access";

export default function Guard({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const path = usePathname();
  const r = useRouter();
  const ok = !!user && access[user.role].includes(path);

  useEffect(() => {
    if (!ready) return;
    if (!user) r.replace("/login");
    else if (!ok) r.replace(home[user.role]);
  }, [ready, user, ok, r]);

  if (!ready || !ok) {
    return (
      <div className="p-8 font-mono text-sm">
        <div className="mb-2 font-semibold">Guard is holding the page. Here is why:</div>
        <pre className="rounded bg-slate-100 p-3 text-xs">
          {JSON.stringify(
            {
              ready,
              path,
              user: user ? { id: user.id, role: user.role } : null,
              ok,
              allowed: user ? access[user.role] : [],
              expectedHome: user ? home[user.role] : null,
            },
            null,
            2,
          )}
        </pre>
      </div>
    );
  }
  return <>{children}</>;
}