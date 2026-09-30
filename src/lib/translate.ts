// src/lib/translate.ts
/**
 * Terjemahan otomatis ID <-> EN.
 *
 * PENTING (arsitektur): situs ini di-export statis (`output: "export"` di
 * next.config.ts), sehingga Route Handler di `src/app/api/**` TIDAK ikut
 * ter-deploy — `/api/translate-text` hanya hidup di `next dev`. Karena itu
 * pemanggilan MyMemory dilakukan LANGSUNG dari browser (CORS diizinkan
 * MyMemory) agar fitur terjemahan tetap jalan di dev maupun di hasil build.
 *
 * Batas API MyMemory ±500 byte per permintaan, jadi teks panjang dipotong
 * per kalimat lalu digabung kembali.
 */
import { parseJsonText } from "./fetchJson";

const MYMEMORY_URL = "https://api.mymemory.translated.net/get";
/** Batas aman per request (MyMemory membatasi panjang `q`). */
const MAX_CHUNK = 450;
const REQUEST_TIMEOUT_MS = 15000;

function chunkText(text: string, maxLen = MAX_CHUNK): string[] {
  if (text.length <= maxLen) return [text];
  const parts = text.split(/(?<=[.!?\n])\s+/);
  const chunks: string[] = [];
  let buffer = "";
  for (const part of parts) {
    const candidate = buffer ? `${buffer} ${part}` : part;
    if (candidate.length > maxLen && buffer) {
      chunks.push(buffer);
      buffer = part;
    } else if (candidate.length > maxLen) {
      // Satu kalimat lebih panjang dari batas: pecah paksa per potongan.
      for (let i = 0; i < part.length; i += maxLen) chunks.push(part.slice(i, i + maxLen));
      buffer = "";
    } else {
      buffer = candidate;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.length > 0 ? chunks : [text];
}

async function translateChunk(chunk: string, sourceLang: string, targetLang: string): Promise<string> {
  const params = new URLSearchParams({
    q: chunk,
    langpair: `${sourceLang}|${targetLang}`,
    mt: "1",
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${MYMEMORY_URL}?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Layanan terjemahan tidak tersedia (${response.status})`);
    }
    // parseJsonText: MyMemory kadang menjawab HTML error (rate limit) —
    // beri pesan jelas alih-alih SyntaxError JSON.parse mentah.
    const data = parseJsonText<{ responseData?: { translatedText?: string } }>(
      await response.text(),
      "MyMemory"
    );
    const translated = typeof data?.responseData?.translatedText === "string"
      ? data.responseData.translatedText.trim()
      : "";
    if (!translated) throw new Error("Hasil terjemahan kosong");
    return translated;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Terjemahkan teks ke `targetLang` ("id" | "en"). Bahasa sumber diasumsikan
 * kebalikan dari target (situs ini dwibahasa ID/EN).
 */
export async function translateText(text: string, targetLang: string): Promise<string> {
  if (!text || text.trim().length === 0) return "";

  const target = targetLang === "en" ? "en" : "id";
  const source = target === "en" ? "id" : "en";
  const chunks = chunkText(text);

  try {
    const results: string[] = [];
    for (const chunk of chunks) {
      results.push(await translateChunk(chunk, source, target));
    }
    return results.join(" ");
  } catch (error) {
    console.error("Error translate:", error);
    throw error;
  }
}
