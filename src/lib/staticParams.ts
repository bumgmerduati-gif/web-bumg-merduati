/**
 * Sumber parameter untuk `generateStaticParams` pada dynamic route
 * (`/berita/[id]`, `/news/[id]`, `/program/[id]`, `/team/[id]`, `/about/[slug]`).
 *
 * Situs ini berjalan dalam DUA mode sekaligus:
 *  1. remote Supabase (bila NEXT_PUBLIC_SUPABASE_URL + ANON_KEY terpasang), dan
 *  2. salinan lokal `/public/recovery-data/*.json` (+ localStorage) yang dipakai
 *     otomatis oleh klien hybrid saat remote mati/kosong — lihat clientBuilder.ts.
 *
 * Karena halaman detail memakai `dynamicParams = false` (wajib untuk
 * `output: "export"`), SETIAP id yang tidak ada di `generateStaticParams` akan
 * 404. Maka daftar param harus **gabungan remote + lokal**. Sebelumnya halaman
 * detail hanya mengembalikan `[{ id: "0" }]` saat env Supabase kosong, padahal
 * halaman daftar (`/berita`) dirender dari data lokal ber-id 11/12/15/16 →
 * setiap tautan `/berita/<id>` mati (404/500) di `next dev` maupun di `out/`.
 * Gagal-remote yang mengembalikan `[]` juga membuat build export error
 * ("missing param ... required with output: export").
 *
 * PENTING: berkas ini memakai `node:fs` sehingga HANYA boleh diimpor dari
 * Server Component (page.tsx), jangan dari komponen klien.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { REMOTE_TIMEOUT_MS, withTimeout } from "./clientBase";

const DATA_DIR = path.join(process.cwd(), "public", "recovery-data");

/**
 * Baris data pemulihan untuk satu tabel, dibaca langsung dari cakram saat
 * build/dev (tanpa fetch, jadi tidak terpengaruh CORS/remote yang mati).
 * Nama berkas mengikuti `_meta.json` bila ada, dengan konvensi `<table>.json`.
 */
export function readLocalRows(table: string): Record<string, unknown>[] {
  const candidates: string[] = [];
  try {
    const meta = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "_meta.json"), "utf8")
    ) as { tables?: Record<string, { file?: string }> };
    const file = meta?.tables?.[table]?.file;
    if (file) candidates.push(file);
  } catch {
    // _meta.json opsional (mungkin tidak ikut ter-deploy) → pakai nama konvensi.
  }
  candidates.push(`${table}.json`);

  for (const file of candidates) {
    // Cegah nama berkas dari _meta.json keluar dari folder data.
    if (file.includes("/") || file.includes("\\") || file.includes("..")) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf8")) as unknown;
      if (Array.isArray(parsed)) return parsed as Record<string, unknown>[];
      if (parsed && typeof parsed === "object") return [parsed as Record<string, unknown>];
    } catch {
      // Berkas hilang / bukan JSON valid → coba kandidat berikutnya.
    }
  }
  return [];
}

/** Nilai satu kolom dari data pemulihan (mis. `id` posts, `key` about_content). */
export function localColumnValues(table: string, column: string): string[] {
  const values: string[] = [];
  for (const row of readLocalRows(table)) {
    const value = row[column];
    if (value === null || value === undefined || String(value).trim() === "") continue;
    values.push(String(value));
  }
  return values;
}

interface RemoteResult {
  data?: Record<string, unknown>[] | null;
  error?: { message?: string } | null;
}

async function remoteColumnValues(table: string, column: string): Promise<string[]> {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  // Mode lokal murni: tidak ada remote yang perlu ditanya.
  if (!url || !key) return [];
  try {
    const supabase = createClient(url, key);
    const query = supabase.from(table).select(column);
    const { data, error } = (await withTimeout(
      query as unknown as Promise<RemoteResult>,
      REMOTE_TIMEOUT_MS
    )) as RemoteResult;
    if (error || !Array.isArray(data)) return [];
    const values: string[] = [];
    for (const row of data) {
      const value = row[column];
      if (value === null || value === undefined || String(value).trim() === "") continue;
      values.push(String(value));
    }
    return values;
  } catch {
    // Remote mati/timeout/anon key dicabut → cukup pakai data lokal.
    return [];
  }
}

function compareParamValues(a: string, b: string): number {
  const na = Number(a);
  const nb = Number(b);
  if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
  return a.localeCompare(b);
}

/**
 * Gabungan nilai remote + lokal (unik, terurut). Selalu mengembalikan minimal
 * satu nilai: static export menolak dynamic route tanpa param apa pun.
 */
export async function collectColumnValues(table: string, column = "id"): Promise<string[]> {
  const values = new Set<string>();
  for (const value of await remoteColumnValues(table, column)) values.add(value);
  for (const value of localColumnValues(table, column)) values.add(value);
  if (values.size === 0) {
    // Placeholder "0": halaman detail tetap ada dan menampilkan pesan
    // "tidak ditemukan" alih-alih menggagalkan build.
    values.add("0");
  }
  return [...values].sort(compareParamValues);
}

/**
 * Cari satu baris data (remote Supabase dulu bila terpasang, lalu fallback ke lokal).
 * Berguna untuk Server Component yang memerlukan data baris untuk `generateMetadata`.
 */
export async function findLocalOrRemoteRow(
  table: string,
  column: string,
  value: string | number
): Promise<Record<string, unknown> | null> {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const targetStr = String(value);

  // 1. Coba remote Supabase jika env tersedia
  if (url && key) {
    try {
      const supabase = createClient(url, key);
      const query = supabase.from(table).select("*").eq(column, value).maybeSingle();
      const { data, error } = (await withTimeout(
        query as unknown as Promise<{ data: Record<string, unknown> | null; error: unknown }>,
        REMOTE_TIMEOUT_MS
      )) as { data: Record<string, unknown> | null; error: unknown };

      if (!error && data) {
        return data;
      }
    } catch {
      // Remote gagal/timeout -> lanjut ke lokal
    }
  }

  // 2. Fallback baca langsung dari data lokal di cakram
  for (const row of readLocalRows(table)) {
    if (String(row[column]) === targetStr) {
      return row;
    }
  }

  return null;
}

