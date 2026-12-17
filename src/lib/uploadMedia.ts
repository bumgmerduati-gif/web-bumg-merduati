// src/lib/uploadMedia.ts
import { supabase } from "./supabaseClient";
import { optimizeImage } from "./optimizeImage";
import type { MediaItem } from "./newsAutomation";

export interface UploadMediaOptions {
  /** false = unggah file apa adanya (wajib untuk QRIS agar tetap bisa dipindai). */
  optimize?: boolean;
}

/**
 * Tipe gambar yang diterima endpoint PHP hosting (public_html/api/upload.php).
 * Tipe lain (mis. SVG logo, PDF laporan, GeoJSON) tetap lewat Supabase Storage.
 */
const HOSTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const DEFAULT_UPLOAD_ENDPOINT = "/api/upload.php";

function uploadEndpoint(): string {
  return (process.env.NEXT_PUBLIC_UPLOAD_ENDPOINT ?? DEFAULT_UPLOAD_ENDPOINT).trim();
}

function uploadToken(): string {
  return (process.env.NEXT_PUBLIC_UPLOAD_TOKEN ?? "").trim();
}

const HOSTED_IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const HOSTED_VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const HOSTED_VIDEO_EXTENSIONS = new Set(["mp4", "webm"]);

/** True bila berkas gambar raster ini akan dikirim ke endpoint hosting cPanel. */
export function isHostedImageFile(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  if (HOSTED_IMAGE_TYPES.has(type)) return true;
  // Sebagian browser/berkas memberi MIME kosong; andalkan ekstensi.
  if (type && type !== "application/octet-stream") return false;
  const ext = (file.name || "").split(".").pop()?.toLowerCase() || "";
  return HOSTED_IMAGE_EXTENSIONS.has(ext);
}

/** True bila berkas video ini akan dikirim ke endpoint hosting cPanel. */
export function isHostedVideoFile(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  if (HOSTED_VIDEO_TYPES.has(type)) return true;
  if (type && type !== "application/octet-stream") return false;
  const ext = (file.name || "").split(".").pop()?.toLowerCase() || "";
  return HOSTED_VIDEO_EXTENSIONS.has(ext);
}

/**
 * Upload gambar ke endpoint PHP di hosting (public_html/api/upload.php).
 * Endpoint mengembalikan JSON { success: true, url: "https://domain/uploads/..." }.
 */
export async function uploadToHosting(file: File): Promise<string> {
  const endpoint = uploadEndpoint();
  if (!endpoint) {
    throw new Error("Endpoint upload hosting belum dikonfigurasi (NEXT_PUBLIC_UPLOAD_ENDPOINT).");
  }

  const formData = new FormData();
  formData.append("file", file, file.name || "gambar");

  const headers = new Headers();
  const token = uploadToken();
  if (token) headers.set("X-Upload-Token", token);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      body: formData,
      headers,
    });
  } catch {
    throw new Error("Tidak dapat terhubung ke endpoint upload hosting.");
  }

  interface UploadResponse {
    success?: unknown;
    url?: unknown;
    error?: unknown;
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  let payload: UploadResponse | null = null;
  if (contentType.includes("application/json")) {
    try {
      payload = (await response.json()) as UploadResponse;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || !payload || payload.success !== true) {
    const message =
      payload && typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : `Upload gagal (HTTP ${response.status}). Pastikan endpoint PHP aktif dan konfigurasi server benar.`;
    throw new Error(message);
  }

  if (typeof payload.url !== "string" || !payload.url.trim()) {
    throw new Error("Endpoint upload tidak mengembalikan URL gambar.");
  }

  let parsed: URL;
  try {
    parsed = new URL(payload.url);
  } catch {
    throw new Error("URL gambar dari endpoint upload tidak valid.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Protokol URL gambar dari endpoint upload tidak diizinkan.");
  }

  return payload.url;
}

/**
 * Unggah satu file media berita ke hosting dan kembalikan item terstruktur
 * `{ type: "image" | "video", url }` dengan URL absolut dari endpoint PHP.
 * Gambar dikompres dulu di klien; video dikirim apa adanya (maks 50 MB).
 */
export async function uploadMediaItem(file: File): Promise<MediaItem> {
  const type = (file.type || "").toLowerCase();
  const ext = (file.name || "").split(".").pop()?.toLowerCase() || "";

  if (isHostedImageFile(file)) {
    const optimized = await optimizeImage(file);
    const url = await uploadToHosting(optimized);
    return { type: "image", url };
  }

  if (isHostedVideoFile(file)) {
    const url = await uploadToHosting(file);
    return { type: "video", url };
  }

  throw new Error(
    `Format media tidak didukung (${file.name || type || ext}). Gunakan gambar JPG/PNG/WebP atau video MP4/WebM.`
  );
}

/** Unggah banyak file media berurutan; laporan progres lewat callback opsional. */
export async function uploadMediaFiles(
  files: File[],
  onProgress?: (info: { index: number; total: number; file: File }) => void
): Promise<MediaItem[]> {
  const results: MediaItem[] = [];
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    onProgress?.({ index: i, total: files.length, file });
    try {
      results.push(await uploadMediaItem(file));
    } catch (err: unknown) {
      const message = err instanceof Error && err.message ? err.message : "Upload gagal.";
      throw new Error(`${file.name || `File ${i + 1}`}: ${message}`);
    }
  }
  return results;
}

export async function uploadMedia(
  file: File,
  bucket = "media",
  options?: UploadMediaOptions
): Promise<string> {
  // Kompresi/resize di klien sebelum upload — nama file ikut file hasil
  // optimasi supaya ekstensi dan isi (mis. .webp) selalu konsisten.
  const uploadFile =
    options?.optimize === false ? file : await optimizeImage(file);

  // Foto baru (JPG/PNG/WebP) disimpan ke folder hosting cPanel (public_html/uploads)
  // agar tidak membebani Supabase Storage. URL hasilnya tetap disimpan ke kolom
  // gambar di Supabase seperti biasa; URL lama dari Supabase tidak diubah.
  if (bucket === "media" && isHostedImageFile(uploadFile)) {
    return uploadToHosting(uploadFile);
  }

  // Fallback: berkas non-gambar / bucket lain (mis. reports, GeoJSON) tetap
  // memakai Supabase Storage seperti sebelumnya.
  const fileName = `${Date.now()}_${uploadFile.name.replace(/\s+/g, "_")}`;
  const { error } = await supabase.storage.from(bucket).upload(fileName, uploadFile);
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
}
