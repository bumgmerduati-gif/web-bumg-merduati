/**
 * Helper fetch JSON yang aman dari `SyntaxError: JSON.parse: unexpected
 * character at line 1 column 1`.
 *
 * Error itu muncul setiap `response.json()` dipanggil pada body yang BUKAN
 * JSON — hampir selalu HTML (`<...`) dari:
 *  - SPA fallback `/* -> /index.html 200` yang ikut melayani file `.json`
 *    yang hilang (halaman peta, /recovery-data/*.json),
 *  - error page HTML dari API pihak ketiga (Nominatim 403, dsb),
 *  - `fetch("")` (publicUrl kosong) yang me-fetch halaman aktif sendiri,
 *  - GeoJSON upload yang sebenarnya file lain (salah ekstensi).
 *
 * Aturan pakai: JANGAN panggil `response.json()` langsung di kode aplikasi.
 * Pakai `fetchJson` (melempar error deskriptif) atau `fetchJsonOptional`
 * (mengembalikan null + warn, untuk jalur fallback yang memang opsional).
 */
"use client";

export function parseJsonText<T>(text: string, url: string): T {
  if (!text || !text.trim()) {
    throw new Error(`Respons kosong (bukan JSON) dari ${url}.`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const snippet = text.trim().slice(0, 120).replace(/\s+/g, " ");
    throw new Error(
      `Respons bukan JSON valid dari ${url} (diawali: ${JSON.stringify(snippet)}). ` +
        `Kemungkinan menerima halaman HTML — cek SPA fallback/redirect atau file yang hilang.`
    );
  }
}

/**
 * Guard GeoJSON sebelum dipakai Leaflet: hanya objek dengan `type` string
 * (Feature/FeatureCollection/dll) yang lolos. Nilai lain (HTML string yang
 * lolos parse, array, null) ditolak dengan pesan jelas — bukan SyntaxError
 * mentah di console.
 */
export function parseGeoJsonText(text: string, url: string): Record<string, unknown> {
  const parsed = parseJsonText<unknown>(text, url);
  if (
    parsed !== null &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    typeof (parsed as Record<string, unknown>).type === "string"
  ) {
    return parsed as Record<string, unknown>;
  }
  const snippet = text.trim().slice(0, 120).replace(/\s+/g, " ");
  throw new Error(
    `Isi ${url} bukan GeoJSON (tidak ada properti "type"). ` +
      `Diawali: ${JSON.stringify(snippet)}.`
  );
}

/**
 * Fetch + parse JSON dengan validasi content-type.
 * Melempar Error deskriptif (bukan SyntaxError mentah) bila bukan JSON.
 */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`Gagal memuat ${url} (HTTP ${res.status}).`);
  }
  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();
  if (contentType && !/json|geo\+json|javascript/i.test(contentType)) {
    const snippet = text.trim().slice(0, 120).replace(/\s+/g, " ");
    throw new Error(
      `Respons bukan JSON dari ${url} (content-type: ${contentType || "tidak ada"}, ` +
        `diawali: ${JSON.stringify(snippet)}). Kemungkinan menerima halaman HTML — ` +
        `cek SPA fallback/redirect atau file yang hilang.`
    );
  }
  return parseJsonText<T>(text, url);
}

/**
 * Varian opsional: gagal (jaringan, HTTP error, bukan JSON) → warn + null.
 * Untuk jalur fallback yang memang boleh kosong (GeoJSON peta, data lokal).
 */
export async function fetchJsonOptional<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    return await fetchJson<T>(url, init);
  } catch (err) {
    console.warn(`[fetchJson] melewati ${url}:`, err instanceof Error ? err.message : err);
    return null;
  }
}
