/**
 * RPC hybrid: Supabase dulu, otomatis jatuh ke implementasi lokal
 * (`src/lib/localRpc.ts`) bila remote mati, belum dikonfigurasi, atau fungsi
 * server belum ada (migration `supabase/rbac_hardening.sql` belum dijalankan).
 *
 * Semua pemanggilan RPC di aplikasi lewat sini (lihat supabaseClient.ts), jadi
 * /login dan panel RBAC tetap berfungsi di mode lokal maupun saat backend hidup.
 */
"use client";

import { isDeadRemote, isRemoteConfigured, REMOTE_TIMEOUT_MS, realClient, withTimeout } from "./clientBase";
import { isLocalOnly } from "./clientFlags";

export interface RpcResponse {
  data: unknown;
  error: { message: string } | null;
}

/** Pesan error yang menandakan remote tak bisa dipakai (bukan error logis aplikasi). */
const REMOTE_DOWN_PATTERN =
  /failed to fetch|fetch failed|network|timeout|could not find the function|schema cache|does not exist/i;

export async function runHybridRpc(name: string, args?: Record<string, unknown>): Promise<RpcResponse> {
  const payload = args ?? {};

  const runLocal = async (): Promise<RpcResponse | null> => {
    const m = await import("./localRpc");
    return m.runLocalRpc(name, payload);
  };

  if (isRemoteConfigured() && !isDeadRemote() && !(await isLocalOnly())) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = (await withTimeout((realClient as any).rpc(name, payload), REMOTE_TIMEOUT_MS)) as RpcResponse;
      const message = res?.error ? String(res.error?.message ?? res.error) : "";
      if (!message || !REMOTE_DOWN_PATTERN.test(message)) return res;
    } catch {
      /* remote tidak bisa dipakai → lanjut ke lokal */
    }
  }

  const local = await runLocal();
  if (local) return local;

  return {
    data: null,
    error: { message: `Fungsi ${name} tidak tersedia (remote mati dan tidak ada padanan lokal).` },
  };
}
