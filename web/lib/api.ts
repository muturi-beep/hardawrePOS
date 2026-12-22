function resolveBase(): string {
  const env = process.env.NEXT_PUBLIC_API_URL;
  const isLocalDev = typeof window !== "undefined" && window.location.hostname === "localhost";

  // On a deployed host, ignore any localhost env value — Services shares one origin.
  if (env && /^https?:\/\/(localhost|127\.0\.0\.1)\b/i.test(env) && !isLocalDev) {
    return "/api";
  }
  if (env && /^https?:\/\//i.test(env)) return env;
  if (env && env.startsWith("/")) return env;
  if (!isLocalDev) return "/api";
  return "http://localhost:4000/api";
}

const BASE = resolveBase();

// TEMP diagnostic — remove after deploy is verified
if (typeof window !== "undefined") {
  console.log("[api] env:", process.env.NEXT_PUBLIC_API_URL, "| BASE:", BASE, "| host:", window.location.hostname);
}

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown } = {},
): Promise<T> {
  let token = "";
  try { token = localStorage.getItem("hwpos_token") || ""; } catch {}

  const res = await fetch(BASE + path, {
    method: opts.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => null);

  // 401 on authenticated endpoints with a token → force logout
  if (res.status === 401 && !path.startsWith("/auth/") && token) {
    try {
      localStorage.removeItem("hwpos_token");
      localStorage.removeItem("hwpos_user");
    } catch {}
    window.location.href = "/login";
  }

  // 402 → tenant is past_due. Tell the SubscriptionProvider to refresh immediately
  // (so the banner appears on any write attempt even if polling hasn't run yet).
  if (res.status === 402) {
    try { window.dispatchEvent(new Event("subscription-expired")); } catch {}
  }

  if (!res.ok) {
    const m = data?.message;
    throw new Error(Array.isArray(m) ? m.join(", ") : m || "Something went wrong");
  }
  return data as T;
}