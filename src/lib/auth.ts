/**
 * Sesi admin.
 *
 * Sejak hardening RBAC (supabase/rbac_hardening.sql), login menghasilkan
 * `token` sesi yang divalidasi DI SERVER (@see admin_whoami / admin_set_password).
 * Token ini yang dipakai sebagai bukti identitas untuk operasi sensitif, jadi
 * izin tidak lagi hanya ditentukan oleh localStorage di browser.
 *
 * Pada mode lokal (Supabase tidak aktif), token dibuat & diperiksa oleh
 * `src/lib/localRpc.ts` terhadap data lokal perangkat pengguna.
 */
"use client";

import { supabase } from "./supabaseClient";
import { isRemoteConfigured, isSupabaseAuthMode } from "./clientBase";

export const SESSION_KEY = "bumg-session-v1";
/** Kunci sesi lama (sebelum rebranding) — dibaca sekali lalu dimigrasikan. */
const LEGACY_SESSION_KEY = "timang-session-v1";

export interface AdminSession {
  user_id: number;
  name: string;
  email: string;
  role_id: number | null;
  login_at: string;
  /** Token sesi server (kosong bila login lewat jalur warisan). */
  token?: string | null;
}

/** Hex SHA-256 (dipakai antara lain oleh RbacManager untuk tampilan hash). */
export { sha256Hex, hashPassword, newSalt, newToken } from "./hash";


export function getSession(): AdminSession | null {
  try {
    const raw =
      window.localStorage.getItem(SESSION_KEY) ??
      window.localStorage.getItem(LEGACY_SESSION_KEY);
    if (!raw || !raw.trim()) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    // Bentuk sesi tidak dikenal (mis. localStorage korup / keisi HTML oleh
    // extension) → anggap tidak ada sesi, jangan lempar SyntaxError mentah.
    if (!parsed || typeof parsed !== "object" || typeof parsed.user_id !== "number") return null;
    // Migrasi sesi lama ke kunci baru (tanpa memaksa login ulang).
    if (!window.localStorage.getItem(SESSION_KEY)) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(parsed));
      window.localStorage.removeItem(LEGACY_SESSION_KEY);
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setSession(session: AdminSession) {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch { /* abaikan */ }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(LEGACY_SESSION_KEY);
  } catch { /* abaikan */ }
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  session?: AdminSession;
}

/**
 * Verifikasi email+password.
 *
 * Dua jalur:
 *  - `NEXT_PUBLIC_BUMG_AUTH_MODE=supabase` → password diverifikasi Supabase Auth
 *    (bcrypt), lalu RPC `bumg_auth_issue_session` menerbitkan token sesi aplikasi.
 *  - default → RPC `verify_admin_login` (SHA-256+salt, kompatibel mode lokal).
 */
export async function loginWithCredentials(emailRaw: string, password: string): Promise<LoginResult> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) return { ok: false, error: "Email dan password wajib diisi." };

  if (isSupabaseAuthMode() && isRemoteConfigured()) {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authError) return { ok: false, error: "Email atau password salah, atau akun dinonaktifkan." };
    if (!authData?.user) return { ok: false, error: "Login Supabase Auth gagal." };

    const { data, error } = await supabase.rpc("bumg_auth_issue_session");
    if (error) {
      return {
        ok: false,
        error:
          "Login berhasil tetapi akun belum ditautkan ke RBAC. Hubungi Super Admin: " + error.message,
      };
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | { user_id: number; name: string; email: string; role_id: number | null; session_token: string }
      | null
      | undefined;
    if (!row || row.user_id === undefined) {
      return { ok: false, error: "Akun belum ditautkan ke pengguna BUMG (lihat auth_bridge.sql)." };
    }
    const session: AdminSession = {
      user_id: row.user_id,
      name: row.name,
      email: row.email,
      role_id: row.role_id,
      login_at: new Date().toISOString(),
      token: row.session_token ?? null,
    };
    setSession(session);
    return { ok: true, session };
  }

  const { data, error } = await supabase.rpc("verify_admin_login", {
    p_email: email,
    p_password: password,
  });
  if (error) return { ok: false, error: "Gagal masuk: " + error.message };

  const row = (Array.isArray(data) ? data[0] : data) as
    | { user_id: number; name: string; email: string; role_id: number | null; session_token: string }
    | null
    | undefined;

  if (!row || row.user_id === undefined) {
    return { ok: false, error: "Email atau password salah, atau akun dinonaktifkan." };
  }

  const session: AdminSession = {
    user_id: row.user_id,
    name: row.name,
    email: row.email,
    role_id: row.role_id,
    login_at: new Date().toISOString(),
    token: row.session_token ?? null,
  };
  setSession(session);
  return { ok: true, session };
}

/**
 * Cabut sesi: token dihapus di server (bila ada) lalu sesi lokal dibersihkan.
 * Kegagalan pencabutan tidak menghalangi logout lokal.
 */
export async function logout(): Promise<void> {
  const s = getSession();
  if (s?.token) {
    try {
      await supabase.rpc("admin_logout", { p_token: s.token });
    } catch { /* token lokal tetap dihapus di bawah */ }
  }
  if (isSupabaseAuthMode() && isRemoteConfigured()) {
    try {
      await supabase.auth.signOut();
    } catch { /* sesi lokal tetap dibersihkan */ }
  }
  clearSession();
}

/**
 * Pastikan sesi masih valid. Bila token tersedia, keabsahannya diperiksa ke
 * server (otoritatif: akun masih aktif & token belum kedaluwarsa). Bila
 * pemeriksaan gagal karena jaringan/mode lokal, sesi lokal dipercaya agar
 * pengelola tidak terkunci saat offline.
 */
export async function validateSession(): Promise<AdminSession | null> {
  const s = getSession();
  if (!s) return null;

  if (s.token) {
    try {
      const { data, error } = await supabase.rpc("admin_whoami", { p_token: s.token });
      if (!error) {
        const row = (Array.isArray(data) ? data[0] : data) as
          | { user_id: number; name: string; email: string; role_id: number | null }
          | null
          | undefined;
        if (!row || row.user_id === undefined) {
          clearSession(); // token ditolak server (kedaluwarsa / akun nonaktif)
          return null;
        }
        const refreshed: AdminSession = {
          ...s,
          name: row.name,
          email: row.email,
          role_id: row.role_id,
        };
        setSession(refreshed);
        return refreshed;
      }
    } catch { /* jatuh ke pemeriksaan tabel di bawah */ }
  }

  try {
    const { data, error } = await supabase.from("rbac_users").select("*").eq("id", s.user_id).maybeSingle();
    if (error || !data) return s;
    const u = data as { is_active?: boolean; email?: string };
    if (u.is_active === false || String(u.email || "").toLowerCase() !== s.email.toLowerCase()) {
      clearSession();
      return null;
    }
    return s;
  } catch {
    return s;
  }
}

