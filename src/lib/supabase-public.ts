// Minimal read/RPC helper for the PUBLIC part of the site (ads, notice bar, page overrides, stats).
// It uses only the publishable (anon) key, which is meant to be public; what it can reach is decided by Row Level
// Security in supabase/schema.sql. No service-role key is ever used or shipped in the browser.
// When the variables are missing (a fork, a local build) every call resolves to null and the site works unchanged.
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
// Supabase calls the same public key "publishable" (new name) or "anon" (old name); accept either variable.
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabaseConfigured = () => !!URL_ && !!KEY;
export const supabaseEnv = () => ({ url: URL_, key: KEY });

const headers = () => ({ apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" });

/** SELECT through PostgREST. `query` is the part after `?`, e.g. "select=*&active=eq.true". */
export async function sbSelect<T = unknown>(table: string, query = "select=*"): Promise<T[] | null> {
  if (!supabaseConfigured()) return null;
  try {
    const r = await fetch(`${URL_}/rest/v1/${table}?${query}`, { headers: headers() });
    return r.ok ? ((await r.json()) as T[]) : null;
  } catch {
    return null;
  }
}

/** Call a Postgres function (RPC). Fire-and-forget callers can ignore the result. */
export async function sbRpc<T = unknown>(fn: string, args: Record<string, unknown>, keepalive = false): Promise<T | null> {
  if (!supabaseConfigured()) return null;
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: headers(), body: JSON.stringify(args), keepalive });
    if (!r.ok) return null;
    const t = await r.text();
    return t ? (JSON.parse(t) as T) : (null as T | null);
  } catch {
    return null;
  }
}

/** Public URL of a file in a public Storage bucket. */
export const storageUrl = (bucket: string, path: string) => `${URL_}/storage/v1/object/public/${bucket}/${path}`;
