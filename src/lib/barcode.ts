/**
 * Barcode Code 128 (subset B) — encoder murni tanpa dependensi.
 *
 * Dipakai untuk label inventaris aset BUMG: kode inventaris dicetak sebagai
 * barcode, lalu bisa dipindai (scanner USB/Bluetooth bekerja seperti keyboard)
 * ke kolom "Pindai Barcode" di Panel Admin untuk membuka aset yang sama.
 *
 * Format Code 128:
 *  - setiap simbol = 6 elemen (bar/space bergantian, dimulai bar) berjumlah 11 modul;
 *  - START B = 104, STOP = 106 (7 elemen, 13 modul);
 *  - checksum = (104 + Σ (posisi × nilai karakter)) mod 103.
 *
 * Subset B mencakup ASCII 32–126, cukup untuk kode seperti `AST-2026-001`.
 */

/**
 * Tabel pola Code 128 (indeks 0–106). Setiap entri berisi 6 angka yang
 * menyatakan lebar bar/space bergantian; entri STOP (106) punya 7 angka.
 * Diuji di tests/barcode.test.mjs (jumlah modul & checksum).
 */
const CODE128_PATTERNS = `
212222 222122 222221 121223 121322 131222 122213 122312 132212 221213
221312 231212 112232 122132 122231 113222 123122 123221 223211 221132
221231 213212 223112 312131 311222 321122 321221 312212 322112 322211
212123 212321 232121 111323 131123 131321 112313 132113 132311 211313
231113 231311 112133 112331 132131 113123 113321 133121 313121 211331
231131 213113 213311 213131 311123 311321 331121 312113 312311 332111
314111 221411 431111 111224 111422 121124 121421 141122 141221 112214
112412 122114 122411 142112 142211 241211 221114 413111 241112 134111
111242 121142 121241 114212 124112 124211 411212 421112 421211 212141
214121 412121 111143 111341 131141 114113 114311 411113 411311 113141
114131 311141 411131 211412 211214 211232 2331112
`.trim().split(/\s+/);

export const CODE128_START_B = 104;
export const CODE128_STOP = 106;
/** Lebar minimum di kiri/kanan barcode agar scanner bisa membaca (modul). */
export const CODE128_QUIET_ZONE = 10;

/** Karakter yang tidak bisa diwakili subset B diganti `?` agar tetap tercetak. */
function sanitize(value: string): string {
  return (value || "").replace(/[^\x20-\x7E]/g, "?").trim();
}

function valueOf(char: string): number {
  return char.charCodeAt(0) - 32;
}

export function checksumCode128B(value: string): number {
  const text = sanitize(value);
  let sum = CODE128_START_B;
  for (let i = 0; i < text.length; i += 1) sum += (i + 1) * valueOf(text[i]);
  return sum % 103;
}

/**
 * Ubah teks menjadi deret lebar modul, bergantian bar/space dimulai dari bar.
 * Contoh `AST-2026-001` → [2,1,1,2,1,4, …].
 */
export function encodeCode128(value: string): number[] {
  const text = sanitize(value);
  const symbols = [CODE128_START_B, ...[...text].map(valueOf), checksumCode128B(text), CODE128_STOP];
  const widths: number[] = [];
  for (const symbol of symbols) {
    const pattern = CODE128_PATTERNS[symbol];
    if (!pattern) throw new Error(`Simbol Code 128 tidak dikenal: ${symbol}`);
    for (const digit of pattern) widths.push(Number(digit));
  }
  return widths;
}

export interface BarcodeBar {
  /** Posisi awal dalam modul (0 = awal barcode, sudah termasuk quiet zone). */
  x: number;
  /** Lebar batang dalam modul. */
  width: number;
}

/** Batang hitam saja (space dihitung sebagai celah) — siap digambar sebagai <rect>. */
export function code128Bars(value: string): BarcodeBar[] {
  const widths = encodeCode128(value);
  const bars: BarcodeBar[] = [];
  let x = CODE128_QUIET_ZONE;
  widths.forEach((width, index) => {
    if (index % 2 === 0) bars.push({ x, width }); // indeks genap = bar
    x += width;
  });
  return bars;
}

/** Total lebar barcode termasuk quiet zone, dalam modul. */
export function code128Width(value: string): number {
  return encodeCode128(value).reduce((total, width) => total + width, 0) + CODE128_QUIET_ZONE * 2;
}

/** Validasi ringan untuk input manual: subset B hanya ASCII 32–126. */
export function isEncodableCode128(value: string): boolean {
  const text = (value || "").trim();
  return text.length > 0 && /^[\x20-\x7E]+$/.test(text);
}
