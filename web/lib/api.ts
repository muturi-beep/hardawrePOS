const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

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

  // Only force-logout when a real token was sent AND it was rejected.
  // If no token was in storage, the caller is pre-auth (login page, provider
  // mounted outside the guard) — let the error bubble up, don't redirect.
  if (res.status === 401 && !path.startsWith("/auth/") && token) {
    try {
      localStorage.removeItem("hwpos_token");
      localStorage.removeItem("hwpos_user");
    } catch {}
    window.location.href = "/login";
  }

  if (!res.ok) {
    const m = data?.message;
    throw new Error(Array.isArray(m) ? m.join(", ") : m || "Something went wrong");
  }
  return data as T;
}