/**
 * Penomoran inventaris aset BUMG.
 *
 * Format: `AST-<tahun>-<urut 3 digit>`, misalnya `AST-2026-001`.
 *
 * Nomor diambil dari urutan TERTINGGI pada tahun berjalan, bukan dari jumlah
 * baris. Cara ini tetap aman ketika ada aset yang dihapus: `assets.length + 1`
 * bisa menghasilkan kode yang masih dipakai (kolom `inventory_code` unique).
 *
 * Kode ini sekaligus menjadi isi barcode Code 128 pada label aset, jadi
 * karakternya dibatasi ASCII yang aman (`A-Z`, `0-9`, `-`).
 */

export const ASSET_CODE_RE = /^AST-(\d{4})-(\d+)$/;

export function nextInventoryCode(
  existing: { inventory_code?: string | null }[],
  year: number = new Date().getFullYear()
): string {
  let max = 0;
  for (const asset of existing) {
    const match = ASSET_CODE_RE.exec((asset.inventory_code || "").trim().toUpperCase());
    if (match && Number(match[1]) === year) max = Math.max(max, Number(match[2]));
  }
  // Di atas 999 tetap membesar (AST-2026-1000) — tidak dipotong agar unik.
  return `AST-${year}-${String(max + 1).padStart(3, "0")}`;
}

/** Kode inventaris dirapikan: huruf besar, tanpa spasi ganda. */
export function normalizeInventoryCode(value?: string | null): string {
  return (value || "").trim().replace(/\s+/g, "").toUpperCase();
}
