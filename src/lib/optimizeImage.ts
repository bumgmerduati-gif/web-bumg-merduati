/**
 * Kompresi + resize gambar di sisi klien SEBELUM diunggah ke Supabase Storage
 * (Opsi A audit performa gambar — tanpa langganan/infra tambahan).
 *
 * Kenapa di sini: foto kegiatan lapangan sering 500 KB–several MB per file.
 * Dengan resize sisi terpanjang ke 1600px + encoding WebP kualitas 82,
 * file biasanya menyusut 70–85% tanpa penurunan kualitas yang terlihat di web.
 *
 * Aturan aman:
 * - Non-gambar / SVG / GIF animasi / ICO dikirim apa adanya.
 * - File ≤ 250 KB dilewatkan (tidak layak mengorbankan kualitas).
 * - PNG (bertransparansi) TIDAK PERNAH dikonversi ke JPEG — bila browser tidak
 *   bisa encode WebP, file asli dikembalikan agar alpha tidak rusak.
 * - Bila hasil lebih besar dari file asli, file asli dikembalikan.
 * - Gagal decode/encode (format aneh, browser lama) → file asli dikembalikan.
 *   Jadi fungsi ini mustahil merusak alur upload.
 *
 * Pengecualian sadar (dipanggil pemilik file sebelum upload):
 * - Gambar QRIS: kompresi bisa membuat kode sulit dipindai → `skipOptimization`.
 * - Logo situs (LogoManager): jaga ketajaman teks/logo merek.
 */

const DEFAULT_MAX_DIMENSION = 1600;
const DEFAULT_QUALITY = 0.82;
const SKIP_BELOW_BYTES = 250 * 1024;

/** Tipe yang tidak pernah dikompresi (vektor/animasi/ikon). */
const PASSTHROUGH_TYPES = new Set([
  "image/svg+xml",
  "image/gif",
  "image/vnd.microsoft.icon",
]);

/** File yang sengaja diminta dilewatkan oleh pemanggil (mis. QRIS, logo). */
const rawUploads = new WeakSet<object>();

/** Tandai file agar `optimizeImage` mengembalikannya tanpa diubah. */
export function skipOptimization(file: object): void {
  rawUploads.add(file);
}

export interface OptimizeImageOptions {
  /** Sisi terpanjang hasil resize (px). Default 1600 — cukup untuk layar & OG. */
  maxDimension?: number;
  /** Kualitas encoding 0.82. Default 0.82 (titik emas ukuran vs kualitas). */
  quality?: number;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Kompresi/resize File gambar. Selalu mengembalikan File yang AMAN dipakai:
 * file asli bila tidak ada keuntungan atau terjadi kegagalan apa pun.
 */
export async function optimizeImage(
  file: File,
  options: OptimizeImageOptions = {}
): Promise<File> {
  const { maxDimension = DEFAULT_MAX_DIMENSION, quality = DEFAULT_QUALITY } = options;
  try {
    if (typeof window === "undefined") return file;
    if (!(file instanceof File)) return file;
    if (rawUploads.has(file)) return file;
    if (file.size <= SKIP_BELOW_BYTES) return file;

    const type = (file.type || "").toLowerCase();
    if (!type.startsWith("image/") || PASSTHROUGH_TYPES.has(type)) return file;

    const bitmap = await createImageBitmap(file);
    try {
      const { width, height } = bitmap;
      if (!width || !height) return file;

      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);

      // WebP: lebih kecil ~30% dari JPEG di kualitas sama + mendukung alpha.
      let blob = await toBlob(canvas, "image/webp", quality);
      let ext = "webp";

      if (!blob || blob.type !== "image/webp") {
        // Browser tidak bisa encode WebP. PNG JANGAN dipaksa ke JPEG
        // (alpha/hilang → latar jadi hitam) — kirim file asli saja.
        if (type === "image/png") return file;
        blob = await toBlob(canvas, "image/jpeg", quality);
        ext = "jpg";
      }

      // Tidak ada gunanya mengganti bila hasilnya lebih besar/malah sama.
      if (!blob || blob.size >= file.size) return file;

      const base = file.name.replace(/\.[^.]+$/, "") || file.name;
      return new File([blob], `${base}.${ext}`, {
        type: blob.type,
        lastModified: file.lastModified,
      });
    } finally {
      bitmap.close?.();
    }
  } catch {
    // Decode/encode gagal → serahkan file asli, upload tetap jalan.
    return file;
  }
}
