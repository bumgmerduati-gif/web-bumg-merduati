/**
 * Autentikasi sederhana berbasis sesi di sisi klien (client-side auth).
 * Password disimpan sebagai hash SHA-256 di tabel rbac_users, diverifikasi
 * dengan Web Crypto. Bila crypto.subtle tak tersedia (akses via http://IP-LAN
 * yang bukan secure context), dipakai fallback implementasi SHA-256 murni JS.
 *
 * CATATAN KETERBATASAN: ini membatasi akses UI panel, bukan pengganti
 * Supabase Auth. Setelah project Supabase baru aktif, migrasi ke Supabase
 * Auth untuk keamanan penuh (RLS berbasis JWT) sangat disarankan.
 */
"use client";

import { supabase } from "./supabaseClient";
import { DEFAULT_ADMIN_PASSWORD_HASH } from "./rbac";

export const SESSION_KEY = "timang-session-v1";

export interface AdminSession {
  user_id: number;
  name: string;
  email: string;
  role_id: number | null;
  login_at: string;
}

/** SHA-256 murni JS (fallback tanpa crypto.subtle). Input: string UTF-8. */
function sha256Sync(input: string): string {
  const ascii = unescape(encodeURIComponent(input)); // UTF-8 -> bytes
  const maxWord = Math.pow(2, 32);
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let padded = ascii + "\x80";
  while (padded.length % 64 - 56) padded += "\x00";
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    if (j >> 8) return "";
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  const rightRotate = (value: number, amount: number) => (value >>> amount) | (value << (32 - amount));
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ (~e & hash[6]))
        + k[i]
        + (w[i] = i < 16 ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  let result = "";
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}
/* eslint-enable no-bitwise */

/** Hex SHA-256 dari teks (Web Crypto bila ada, fallback JS murni). */
export async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
      const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch { /* lanjut ke fallback */ }
  return sha256Sync(text);
}

export function getSession(): AdminSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AdminSession;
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
  } catch { /* abaikan */ }
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  session?: AdminSession;
}

/** Verifikasi email+password terhadap tabel rbac_users (hybrid: remote → lokal). */
export async function loginWithCredentials(emailRaw: string, password: string): Promise<LoginResult> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) return { ok: false, error: "Email dan password wajib diisi." };

  const { data, error } = await supabase.from("rbac_users").select("*");
  if (error) return { ok: false, error: "Gagal memuat daftar pengguna: " + error.message };

  const users = (data || []) as Array<{
    id: number; name: string; email: string; role_id: number | null;
    is_active?: boolean; password_hash?: string | null;
  }>;
  const user = users.find((u) => String(u.email || "").toLowerCase() === email);
  if (!user) return { ok: false, error: "Email atau password salah." };
  if (user.is_active === false) return { ok: false, error: "Akun ini dinonaktifkan. Hubungi Super Admin." };

  // Admin default dari seed lama (sebelum kolom password ada) tetap bisa login
  // memakai hash bawaan; pengguna lain tanpa hash harus diatur dulu lewat menu RBAC.
  const hash = user.password_hash || (user.id === 1 ? DEFAULT_ADMIN_PASSWORD_HASH : "");
  if (!hash) return { ok: false, error: "Akun ini belum punya password. Atur lewat menu Pengguna & Hak Akses." };

  const attempt = await sha256Hex(password);
  if (attempt !== hash) return { ok: false, error: "Email atau password salah." };

  const session: AdminSession = {
    user_id: user.id,
    name: user.name,
    email: user.email,
    role_id: user.role_id,
    login_at: new Date().toISOString(),
  };
  setSession(session);
  return { ok: true, session };
}

/**
 * Pastikan sesi masih valid: pengguna masih ada & aktif.
 * Bila pengecekan gagal (mis. jaringan mati), sesi lokal dipercaya.
 */
export async function validateSession(): Promise<AdminSession | null> {
  const s = getSession();
  if (!s) return null;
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
