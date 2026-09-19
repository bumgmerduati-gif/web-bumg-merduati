import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase URL atau Anon Key belum terpasang di file .env.local!");
}

export const realClient = createClient(supabaseUrl, supabaseAnonKey);

export const QUERY_METHODS = new Set([
  "select", "insert", "update", "upsert", "delete", "eq", "neq",
  "in", "order", "limit", "range", "single", "maybeSingle",
]);

export const REMOTE_TIMEOUT_MS = 3500;
export const DEAD_HOST = "yagfjztcgeqoamfypeag.supabase.co";

/** True bila URL Supabase menunjuk ke host lama yang sudah mati (NXDOMAIN). */
export function isDeadRemote(): boolean {
  try {
    const u = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") as string;
    return !!u && u.includes(DEAD_HOST);
  } catch {
    return false;
  }
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ${ms}ms`)), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}
