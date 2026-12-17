/**
 * Helper form berita 4W+1H + media multi-file + integrasi webhook n8n.
 *
 * File ini sengaja bebas dari React/DOM/Supabase agar mudah diuji dan dipakai
 * ulang. Penyimpanan ke tabel `posts` Supabase dilakukan oleh komponen form
 * memakai kolom yang sudah ada (title, content, image_url, credit) ditambah
 * kolom opsional `media` (jsonb) untuk daftar gambar/video. Tanpa kolom
 * `media`, situs tetap jalan memakai `image_url` (backward compatible).
 */

export type NewsFormMode = "otomatis" | "manual";

export interface MediaItem {
  type: "image" | "video";
  url: string;
}

export interface FourWOneHData {
  what: string;
  who: string;
  where: string;
  when: string;
  how: string;
}

export interface ManualNewsData {
  title: string;
  summary: string;
  content: string;
}

export interface NewsWebhookPayload {
  mode: NewsFormMode;
  "4w1h"?: FourWOneHData;
  manual?: ManualNewsData;
  image_url: string;
  media: MediaItem[];
  source: string;
  submitted_at: string;
}

export interface GeneratedNewsPost {
  title: string;
  content: string;
  summary?: string;
  image_url?: string;
  media?: MediaItem[];
  credit?: string | null;
}

export interface ParsedWebhookResult {
  post: GeneratedNewsPost | null;
  alreadySaved: boolean;
}

export const NEWS_ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;
export const NEWS_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const NEWS_ALLOWED_VIDEO_EXTENSIONS = ["mp4", "webm"] as const;
export const NEWS_ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm"] as const;

export const NEWS_MAX_IMAGE_MB = 2;
export const NEWS_MAX_VIDEO_MB = 50;
export const NEWS_MAX_IMAGE_COUNT = 10;
export const NEWS_MAX_VIDEO_COUNT = 3;
export const NEWS_MAX_MEDIA_COUNT = 12;

export const N8N_WEBHOOK_TIMEOUT_MS = 120_000;

/** Validasi tipe foto dari MIME atau ekstensi (untuk file tanpa MIME). */
export function isAllowedNewsPhoto(file: { name?: string; type?: string }): boolean {
  const type = (file.type || "").toLowerCase().trim();
  if ((NEWS_ALLOWED_MIME_TYPES as readonly string[]).includes(type)) return true;
  const ext = (file.name || "").split(".").pop()?.toLowerCase() || "";
  return (NEWS_ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

/** Validasi tipe video dari MIME atau ekstensi. */
export function isAllowedNewsVideo(file: { name?: string; type?: string }): boolean {
  const type = (file.type || "").toLowerCase().trim();
  if ((NEWS_ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(type)) return true;
  const ext = (file.name || "").split(".").pop()?.toLowerCase() || "";
  return (NEWS_ALLOWED_VIDEO_EXTENSIONS as readonly string[]).includes(ext);
}

export function classifyNewsMedia(file: { name?: string; type?: string }): "image" | "video" | null {
  if (isAllowedNewsPhoto(file)) return "image";
  if (isAllowedNewsVideo(file)) return "video";
  return null;
}

/** Pesan error ramah untuk satu file media, atau null bila valid. */
export function validateNewsMediaFile(file: { name?: string; type?: string; size?: number }): string | null {
  const kind = classifyNewsMedia(file);
  const name = file.name || "file";
  if (!kind) {
    return `${name}: format tidak didukung. Gunakan gambar JPG/PNG/WebP atau video MP4/WebM.`;
  }
  if (kind === "video" && typeof file.size === "number" && file.size > NEWS_MAX_VIDEO_MB * 1024 * 1024) {
    return `${name}: ukuran video melebihi ${NEWS_MAX_VIDEO_MB} MB.`;
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** URL absolut http/https saja — menolak path relatif, blob:, data:. */
export function isAbsoluteHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function inferMediaTypeFromUrl(url: string): "image" | "video" {
  const clean = url.split("?")[0].split("#")[0].toLowerCase();
  if (/\.(mp4|webm|mov|m4v)$/.test(clean)) return "video";
  return "image";
}

/** Bersihkan array media dari DB/webhook menjadi MediaItem ber-URL absolut. */
export function normalizeMediaList(raw: unknown): MediaItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MediaItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    let url = "";
    let type: "image" | "video" | null = null;
    if (typeof entry === "string") {
      url = entry.trim();
    } else if (entry && typeof entry === "object") {
      const rec = entry as Record<string, unknown>;
      if (typeof rec.url === "string") url = rec.url.trim();
      if (rec.type === "image" || rec.type === "video") type = rec.type;
    }
    if (!isAbsoluteHttpUrl(url)) continue;
    if (!type) type = inferMediaTypeFromUrl(url);
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ type, url });
  }
  return out;
}

/** Media milik satu post: pakai kolom `media` bila ada, fallback ke `image_url`. */
export function mediaFromPost(post: { image_url?: unknown; media?: unknown } | null | undefined): MediaItem[] {
  if (!post) return [];
  const media = normalizeMediaList(post.media);
  if (media.length > 0) return media;
  if (isAbsoluteHttpUrl(post.image_url)) {
    return [{ type: "image", url: post.image_url.trim() }];
  }
  return [];
}

/** URL gambar utama = gambar pertama pada daftar media. */
export function primaryImageUrl(media: MediaItem[]): string {
  const firstImage = media.find((item) => item.type === "image");
  return firstImage ? firstImage.url : "";
}

export function buildNewsPayload(
  mode: NewsFormMode,
  imageUrl: string,
  data: { fourWOneH?: FourWOneHData; manual?: ManualNewsData; media?: unknown },
  now: Date = new Date()
): NewsWebhookPayload {
  const media = normalizeMediaList(data.media);
  const primary = isAbsoluteHttpUrl(imageUrl)
    ? imageUrl.trim()
    : primaryImageUrl(media);
  const base = {
    mode,
    image_url: primary,
    media,
    source: "admin-web-bumg-merduati",
    submitted_at: now.toISOString(),
  };

  if (mode === "otomatis") {
    const f = data.fourWOneH;
    return {
      ...base,
      "4w1h": {
        what: (f?.what || "").trim(),
        who: (f?.who || "").trim(),
        where: (f?.where || "").trim(),
        when: (f?.when || "").trim(),
        how: (f?.how || "").trim(),
      },
    };
  }

  const m = data.manual;
  return {
    ...base,
    manual: {
      title: (m?.title || "").trim(),
      summary: (m?.summary || "").trim(),
      content: (m?.content || "").trim(),
    },
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Ubah teks polos (baris baru) menjadi HTML paragraf yang aman. */
export function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n").map((line) => escapeHtml(line));
      return `<p>${lines.join("<br>")}</p>`;
    })
    .join("\n");
}

/** Isi manual: ringkasan/caption diletakkan sebagai paragraf pembuka (kolom content). */
export function composeManualPostContent(summary: string, content: string): string {
  const parts: string[] = [];
  const cleanSummary = summary.replace(/\r\n?/g, "\n").trim();
  if (cleanSummary) {
    parts.push(`<p><strong>${escapeHtml(cleanSummary).replace(/\n/g, "<br>")}</strong></p>`);
  }
  const body = plainTextToHtml(content);
  if (body) parts.push(body);
  return parts.join("\n");
}

const HTML_CONTENT_RE = /<(p|div|br|h[1-6]|ul|ol|li|blockquote|strong|em|b|i|figure|table)\b/i;

/**
 * Konten dari n8n/AI bisa berupa HTML atau teks polos. HTML dibiarkan untuk
 * disanitasi pemanggil (sanitizeHtml); teks polos diubah menjadi paragraf.
 */
export function normalizeGeneratedContent(content: string): string {
  const trimmed = content.replace(/\r\n?/g, "\n").trim();
  if (!trimmed) return "";
  if (HTML_CONTENT_RE.test(trimmed)) return trimmed;
  return plainTextToHtml(trimmed);
}

export function getN8nWebhookUrl(): string {
  return (process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL || "").trim();
}

export function getN8nWebhookToken(): string {
  return (process.env.NEXT_PUBLIC_N8N_WEBHOOK_TOKEN || "").trim();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function pickString(
  obj: Record<string, unknown> | null,
  keys: string[]
): string {
  if (!obj) return "";
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function tryParseJson(value: string): unknown | null {
  const trimmed = value.trim();
  if (!trimmed || !/^[[{]/.test(trimmed)) return null;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return null;
  }
}

/**
 * Normalisasi respons webhook n8n. Format yang didukung:
 *  - { post: { title, content, image_url?, credit? } }
 *  - { title, content } / { data: {...} } / { result: {...} }
 *  - array (n8n kadang mengembalikan array item)
 *  - { output: "<json string atau teks>" } / { text: "..." }
 *  - { saved: true } / { already_saved: true } bila n8n sudah menyimpan ke DB
 */
export function extractWebhookResult(
  raw: unknown,
  fallback: { title?: string } = {}
): ParsedWebhookResult {
  let current: unknown = raw;
  if (typeof current === "string") {
    const parsed = tryParseJson(current);
    if (parsed !== null) current = parsed;
  }
  if (Array.isArray(current)) current = current[0];
  if (typeof current === "string") {
    const trimmed = current.trim();
    if (!trimmed) return { post: null, alreadySaved: false };
    const parsed = tryParseJson(trimmed);
    if (parsed !== null) return extractWebhookResult(parsed, fallback);
    return {
      post: {
        title: fallback.title || "Berita BUMG Merduati",
        content: normalizeGeneratedContent(trimmed),
      },
      alreadySaved: false,
    };
  }

  const root = asRecord(current);
  if (!root) return { post: null, alreadySaved: false };

  const alreadySaved =
    root.saved === true ||
    root.saved === "true" ||
    root.already_saved === true ||
    root.alreadySaved === true ||
    root.inserted === true;
  if (alreadySaved) return { post: null, alreadySaved: true };

  const candidates: Record<string, unknown>[] = [root];
  for (const key of ["post", "article", "berita", "data", "result", "output", "json"]) {
    const value = root[key];
    if (typeof value === "string") {
      const parsed = tryParseJson(value);
      const rec = asRecord(parsed);
      if (rec) candidates.push(rec);
    } else {
      const rec = asRecord(value);
      if (rec) candidates.push(rec);
    }
  }

  for (const candidate of candidates) {
    const title = pickString(candidate, ["title", "judul", "headline"]);
    const summary = pickString(candidate, ["summary", "excerpt", "ringkasan", "caption"]);
    let content = pickString(candidate, ["content", "isi", "body", "html", "article_content"]);

    if (!content) {
      const textValue = pickString(candidate, ["text", "output"]);
      if (textValue) {
        const parsed = tryParseJson(textValue);
        if (parsed !== null) {
          const nested = extractWebhookResult(parsed, fallback);
          if (nested.post || nested.alreadySaved) return nested;
        } else {
          content = textValue;
        }
      }
    }

    if (content) {
      const imageUrl = pickString(candidate, ["image_url", "image", "foto", "photo"]);
      const mediaRaw = candidate.media ?? (candidate === root ? undefined : root.media);
      const media = normalizeMediaList(mediaRaw);
      const primary = isAbsoluteHttpUrl(imageUrl)
        ? imageUrl.trim()
        : primaryImageUrl(media);
      const creditRaw = candidate.credit;
      const credit = typeof creditRaw === "string" && creditRaw.trim() ? creditRaw.trim() : null;
      return {
        post: {
          title: title || fallback.title || "Berita Kegiatan BUMG Merduati",
          content: normalizeGeneratedContent(content),
          summary: summary || undefined,
          image_url: primary || undefined,
          ...(media.length > 0 ? { media } : {}),
          credit,
        },
        alreadySaved: false,
      };
    }
  }

  return { post: null, alreadySaved: false };
}

function webhookErrorMessageFromBody(rawText: string): string {
  if (!rawText.trim()) return "";
  const parsed = tryParseJson(rawText);
  const rec = asRecord(parsed);
  if (rec) {
    const msg = pickString(rec, ["message", "error", "detail"]);
    if (msg) return msg;
  }
  return rawText.trim().slice(0, 200);
}

/** Kirim payload JSON ke webhook n8n dengan timeout dan header token opsional. */
export async function sendNewsWebhook(
  url: string,
  payload: NewsWebhookPayload,
  token = getN8nWebhookToken(),
  fetchImpl: typeof fetch = fetch
): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), N8N_WEBHOOK_TIMEOUT_MS);

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["X-Webhook-Token"] = token;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        "Waktu tunggu webhook n8n habis. Pastikan workflow n8n sedang berjalan/mendengarkan (klik Execute workflow untuk URL /webhook-test) — atau gunakan Mode Manual."
      );
    }
    throw new Error(
      "Tidak dapat terhubung ke webhook n8n. Periksa URL webhook dan koneksi internet. " +
        "Jika memakai URL /webhook-test, buka workflow di n8n lalu klik Execute workflow agar webhook sedang mendengarkan " +
        "(dan izinkan origin http://localhost:3000 di Options → Allowed Origins). " +
        "Atau gunakan Mode Manual untuk mempublikasikan berita tanpa AI."
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawText = await response.text();
  if (!response.ok) {
    const detail = webhookErrorMessageFromBody(rawText);
    throw new Error(
      `Webhook n8n menolak permintaan (HTTP ${response.status})${detail ? `: ${detail}` : "."}`
    );
  }

  if (!rawText.trim()) return null;
  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    return rawText;
  }
}
