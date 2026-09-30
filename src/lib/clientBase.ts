import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

/** True bila URL + anon key Supabase terpasang pada build/dev ini. */
export function isRemoteConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

if (!isRemoteConfigured()) {
  console.warn(
    "[timang] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY kosong. " +
      "Situs berjalan dari data lokal (/public/recovery-data + localStorage)."
  );
}

/** Channel palsu untuk klien yang belum dikonfigurasi (realtime tidak tersedia). */
function makeNoopChannel() {
  const ch = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on(..._a: any[]) { return ch; },
    subscribe() { return ch; },
    unsubscribe() { return ch; },
  };
  return ch;
}

/**
 * Klien "belum dikonfigurasi": setiap query selesai dengan `error` standar
 * supabase-js (tanpa melempar), supaya lapisan hybrid di `clientBuilder.ts`
 * langsung melayani data lokal dan tidak ada halaman yang crash.
 *
 * Ini penting karena `createClient("", "")` MELEMPAR error saat modul dimuat —
 * dulu hal itu membuat seluruh situs mati bila `.env.local` tidak lengkap
 * (mis. build yang hanya membaca `.env.production`).
 */
function makeUnconfiguredClient(): SupabaseClient {
  const error = () => ({
    message:
      "Supabase belum dikonfigurasi (NEXT_PUBLIC_SUPABASE_URL/ANON_KEY kosong). " +
      "Data dilayani dari salinan lokal.",
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chain: any = new Proxy(
    {
      then: (resolve: (value: unknown) => void) => {
        resolve({ data: null, error: error() });
      },
    },
    {
      get(target, prop: string) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const t = target as any;
        if (prop in t) return t[prop];
        return () => chain;
      },
    }
  );
  const storage = {
    from: () => ({
      upload: async () => ({ data: null, error: error() }),
      getPublicUrl: () => ({ data: { publicUrl: "" } }),
      list: async () => ({ data: [], error: error() }),
      remove: async () => ({ data: null, error: error() }),
    }),
  };
  const client = {
    from: () => chain,
    rpc: () => chain,
    storage,
    channel: () => makeNoopChannel(),
    removeChannel: () => undefined,
  };
  return client as unknown as SupabaseClient;
}

export const realClient: SupabaseClient = isRemoteConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey)
  : makeUnconfiguredClient();

export const QUERY_METHODS = new Set([
  "select", "insert", "update", "upsert", "delete", "eq", "neq",
  "in", "order", "limit", "range", "single", "maybeSingle",
]);

export const REMOTE_TIMEOUT_MS = 3500;
/**
 * Sentinel host mati. Saat ini TIDAK ada host yang mati: project
 * `yagfjztcgeqoamfypeag.supabase.co` hidup lagi dengan anon key baru
 * (.env.local/.env.production), jadi nilai sentinel ini sengaja tidak pernah
 * cocok — pertahankan agar mekanisme "lewati remote tanpa menunggu timeout"
 * tetap tersedia bila suatu saat host benar-benar hilang.
 */
export const DEAD_HOST = "dead-host-never-match.supabase.co";

/** True bila URL Supabase menunjuk host yang sudah mati/berpindah (lihat DEAD_HOST). */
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
