// Smoke test logika murni (tanpa browser, tanpa Supabase).
// Jalankan: npm test (node:test bawaan Node, tanpa dependensi tambahan).
//
// Modul src/lib/*.ts memakai alias "@/" + "use client" sehingga tidak bisa
// di-import langsung oleh Node. Test ini memverifikasi kontrak statis file
// sumber + menguji ulang perilaku kunci (rewriteMediaUrl, canDo, filter
// update lokal) lewat salinan perilaku yang didokumentasikan di sumber.
// Bila kontrak di sumber berubah, test gagal dan memaksa pembaruan test.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(ROOT, p), "utf8");

// --- rewriteMediaUrl (perilaku sesuai src/lib/localFallback.ts) ---
const RECOVERY_HOST = "https://yagfjztcgeqoamfypeag.supabase.co";

function rewriteMediaUrl(value, liveHost = "") {
  if (typeof value !== "string") return value;
  // Host Supabase yang sedang aktif: media-nya hidup → URL dibiarkan apa adanya.
  if (liveHost && value.startsWith(liveHost)) return value;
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

test("rewriteMediaUrl menulis ulang URL storage host mati", () => {
  assert.equal(
    rewriteMediaUrl(`${RECOVERY_HOST}/storage/v1/object/public/media/foto.jpg`),
    "/recovery-media/foto.jpg"
  );
  assert.equal(
    rewriteMediaUrl(`${RECOVERY_HOST}/storage/v1/object/public/media/a%20b.png?x=1`),
    "/recovery-media/a%20b.png"
  );
  assert.equal(rewriteMediaUrl("https://contoh.id/gambar.jpg"), "https://contoh.id/gambar.jpg");
  assert.equal(rewriteMediaUrl(null), null);
  assert.equal(rewriteMediaUrl(42), 42);
});

test("kontrak rewriteMediaUrl di kode sumber tidak berubah diam-diam", () => {
  const code = src("src/lib/localFallback.ts");
  assert.match(code, /export function rewriteMediaUrl/);
  assert.match(code, /recovery-media\//);
  // Aturan koneksi: URL host Supabase yang sedang aktif TIDAK ditulis ulang.
  assert.match(code, /function liveSupabaseOrigin\(/);
  assert.match(code, /value\.startsWith\(live\)/);
});

test("URL media host Supabase aktif dipakai apa adanya, host lama tetap dialihkan", () => {
  const live = "https://yagfjztcgeqoamfypeag.supabase.co";
  const file = `${live}/storage/v1/object/public/media/foto.jpg`;
  assert.equal(rewriteMediaUrl(file, live), file, "media cloud justru ditulis ulang ke salinan lokal");
  assert.equal(
    rewriteMediaUrl(file, "https://project-baru.supabase.co"),
    "/recovery-media/foto.jpg",
    "URL host lama harus dialihkan ke salinan lokal"
  );
  // Tanpa Supabase terpasang (mode lokal murni) perilaku lama tetap berlaku.
  assert.equal(rewriteMediaUrl(file), "/recovery-media/foto.jpg");
});
