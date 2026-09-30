"use client";
import { isRemoteConfigured } from "./clientBase";

/** Saklar mode lokal lama (per-browser). Kini hanya dibersihkan, tidak dipakai. */
const LEGACY_BROWSER_FLAG = "timang-force-local";

/**
 * True bila aplikasi harus memakai data lokal saja:
 * - `NEXT_PUBLIC_FORCE_LOCAL=1` (saklar tingkat build/deploy), atau
 * - env Supabase belum diisi sama sekali (tidak ada remote yang bisa dipakai).
 *
 * PENTING — saklar per-browser `localStorage["timang-force-local"] = "1"`
 * SUDAH TIDAK DIPAKAI LAGI. Nilai itu bisa tertinggal di profil pengunjung dan
 * membuat situs seolah "gagal terhubung" ke Supabase padahal host + anon key
 * valid (remote sudah punya fallback otomatis sendiri saat jaringan/RLS gagal,
 * lihat clientBuilder.ts), jadi bekasnya dihapus sekali saat aplikasi dimuat.
 */
export async function isLocalOnly(): Promise<boolean> {
  if (typeof window !== "undefined") {
    try {
      if (window.localStorage.getItem(LEGACY_BROWSER_FLAG) !== null) {
        window.localStorage.removeItem(LEGACY_BROWSER_FLAG);
        console.info(
          '[timang] Saklar lama localStorage["timang-force-local"] dihapus; ' +
            "mode data mengikuti NEXT_PUBLIC_FORCE_LOCAL + kredensial Supabase."
        );
      }
    } catch {
      /* localStorage diblokir (mode privat) → abaikan */
    }
  }
  if (!isRemoteConfigured()) return true;
  return process.env.NEXT_PUBLIC_FORCE_LOCAL === "1";
}
