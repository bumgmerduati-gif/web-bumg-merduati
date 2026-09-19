/**
 * Fallback lokal: data hasil pemulihan dari cache browser
 * (recovery/dump-vscode -> disalin ke /public/recovery-data)
 * + gambar di /public/recovery-media.
 *
 * Dipakai otomatis oleh supabaseClient: query yang gagal di remote
 * (project Supabase mati -> TypeError: Failed to fetch) dilayani
 */
"use client";

import { buildRbacSeed } from "./rbac";

export const RECOVERY_HOST = "https://yagfjztcgeqoamfypeag.supabase.co";

export type Row = Record<string, unknown>;

const LS_KEY = "timang-local-fallback-v1";
const LS_EMPTY_KEY = "timang-local-fallback-emptied-v1";

/** Tabel yang sengaja dikosongkan user (semua baris dihapus) — jangan di-seed ulang. */
function lsEmptied(table: string): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    const raw = window.localStorage.getItem(LS_EMPTY_KEY);
    if (!raw) return false;
    const all = JSON.parse(raw) as Record<string, boolean>;
    return all?.[table] === true;
  } catch {
    return false;
  }
}

function lsSetEmptied(table: string, emptied: boolean) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const raw = window.localStorage.getItem(LS_EMPTY_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    if (emptied) all[table] = true;
    else delete all[table];
    window.localStorage.setItem(LS_EMPTY_KEY, JSON.stringify(all));
  } catch {
    /* abaikan */
  }
}

function lsGet(table: string): Row[] | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, Row[]>;
    const rows = all?.[table];
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

function lsSet(table: string, rows: Row[]) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const raw = window.localStorage.getItem(LS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, Row[]>) : {};
    all[table] = rows;
    window.localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch {
    /* abaikan */
  }
}

const cache: Record<string, Row[] | null> = {};
let manifest: Record<string, { file: string }> | null = null;

/**
 * Seed bawaan untuk tabel yang tidak tertangkap cache browser (halamannya
 * tidak sempat dibuka di Simple Browser) tapi dibutuhkan UI — sama isinya
 * dengan INSERT default di supabase/gallery_program_categories.sql.
 * Disimpan ke localStorage agar bisa ditambah/diubah/rename via /admin.
 */
const LOCAL_SEEDS: Record<string, Row[]> = {
  gallery_categories: [
    { id: 1, name: "Kegiatan", created_at: new Date(0).toISOString() },
    { id: 2, name: "Pendampingan", created_at: new Date(0).toISOString() },
    { id: 3, name: "Edukasi", created_at: new Date(0).toISOString() },
    { id: 4, name: "Dokumentasi", created_at: new Date(0).toISOString() },
  ],
  gallery: [],
  rbac_roles: (buildRbacSeed(new Date(0).toISOString()).roles as unknown as Row[]),
  rbac_permissions: (buildRbacSeed(new Date(0).toISOString()).permissions as unknown as Row[]),
  rbac_users: (buildRbacSeed(new Date(0).toISOString()).users as unknown as Row[]),
};

async function loadManifest(): Promise<Record<string, { file: string }>> {
  if (manifest) return manifest;
  try {
    const res = await fetch("/recovery-data/_meta.json", { cache: "force-cache" });
    if (!res.ok) throw new Error(`meta ${res.status}`);
    const meta = (await res.json()) as { tables?: Record<string, { file: string }> };
    manifest = meta.tables ?? {};
  } catch {
    manifest = {};
  }
  return manifest;
}

export async function loadLocalTable(table: string): Promise<Row[]> {
  const edited = lsGet(table);
  // Seed bawaan didahulukan: instan, tanpa fetch (menghindari timeout saat
  // banyak request JSON 404 paralel). File JSON hanya dipakai untuk tabel
  // yang TIDAK punya seed (= data asli hasil pemulihan cache browser).
  const seed = LOCAL_SEEDS[table];
  // Override localStorage hanya dihormati bila berisi data. Array kosong
  // peninggalan versi lama (sebelum seed bawaan ada) diabaikan supaya seed
  // tetap dipakai — inilah yang memicu pesan "migration belum dijalankan"
  // di panel admin galeri walau kode fallback sudah benar. Pengecualian:
  // user yang memang sengaja mengosongkan tabel (tercatat di LS_EMPTY_KEY).
  if (edited && edited.length > 0) return edited;
  if (edited && edited.length === 0 && lsEmptied(table)) {
    cache[table] = [];
    return [];
  }
  if (cache[table]) return cache[table] as Row[];
  if (seed) {
    const rows = seed.map((r) => ({ ...r }));
    cache[table] = rows;
    lsSet(table, rows);
    return rows;
  }
  const map = await loadManifest();
  const entry = map[table];
  const files: string[] = entry?.file ? [entry.file] : [`${table}.json`];
  for (const file of files) {
    try {
      const res = await fetch(`/recovery-data/${file}`, { cache: "force-cache" });
      if (!res.ok) continue;
      const json = (await res.json()) as Row[] | Row | null;
      if (json === null || json === undefined) continue;
      const rows = Array.isArray(json) ? json : [json];
      cache[table] = rows;
      return rows;
    } catch {
      continue;
    }
  }
  cache[table] = [];
  return [];
}

export function saveLocalTable(table: string, rows: Row[]) {
  cache[table] = rows;
  lsSet(table, rows);
  // Catat bila user memang mengosongkan tabel, agar seed tidak menghidupkannya lagi.
  lsSetEmptied(table, rows.length === 0);
}

export function toNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  return null;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  const na = toNumber(a);
  const nb = toNumber(b);
  if (na !== null && nb !== null) return na - nb;
  const sa = String(a);
  const sb = String(b);
  if (!Number.isNaN(Date.parse(sa)) && !Number.isNaN(Date.parse(sb))) {
    return Date.parse(sa) - Date.parse(sb);
  }
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

export function compareRows(a: unknown, b: unknown): number {
  return compareValues(a, b);
}

/** Tulis ulang URL storage lama (project mati) ke /recovery-media/<file>. */
export function rewriteMediaUrl(value: unknown): unknown {
  if (typeof value !== "string") return value;
  if (!value.includes(RECOVERY_HOST)) return value;
  const m = value.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/(.+?)(?:[?#].*)?$/);
  if (!m) return value;
  let name = m[1];
  try {
    name = decodeURIComponent(m[1]);
  } catch {
    name = m[1];
  }
  const base = name.split("/").pop() ?? name;
  if (!base || /[?#]/.test(base)) return value;
  return `/recovery-media/${encodeURIComponent(base)}`;
}

export function rewriteRowMedia<T>(row: T): T {
  if (Array.isArray(row)) return row.map(rewriteRowMedia) as unknown as T;
  if (row && typeof row === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
      if (v !== null && typeof v === "object") out[k] = rewriteRowMedia(v);
      else out[k] = rewriteMediaUrl(v);
    }
    return out as T;
  }
  return row;
}
