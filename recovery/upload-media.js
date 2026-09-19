/**
 * Upload file hasil pemulihan (recovery/media-vscode/) ke bucket Supabase baru.
 *
 * Nama file dipertahankan persis supaya URL yang tersimpan di database
 * (image_url / logo_url / file_url) tetap valid tanpa perlu diubah.
 *
 * Prasyarat:
 *   - .env.local sudah berisi NEXT_PUBLIC_SUPABASE_URL + key project baru.
 *   - recovery/seed.sql sudah dijalankan (membuat bucket + policy anon).
 *
 * Pemakaian:
 *   node recovery/upload-media.js            # bucket "media"
 *   node recovery/upload-media.js media      # eksplisit
 *
 * Key opsional lewat env: SUPABASE_SERVICE_ROLE_KEY (lebih pasti berhasil).
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MEDIA_DIR = path.join(__dirname, "media-vscode");

function loadEnv() {
  const envPath = path.join(ROOT, ".env.local");
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

async function main() {
  const env = { ...loadEnv(), ...process.env };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const bucket = process.argv[2] || "media";

  if (!url || !key) {
    console.error(
      "GAGAL: NEXT_PUBLIC_SUPABASE_URL / key tidak ditemukan di .env.local.\n" +
        "Isi dulu kredensial project Supabase baru, lalu jalankan ulang."
    );
    process.exit(1);
  }
  if (!/^sb_publishable_|^eyJ/.test(key) && key.length < 30) {
    console.warn("PERINGATAN: format key terlihat tidak biasa — lanjutkan saja.");
  }
  if (!fs.existsSync(MEDIA_DIR)) {
    console.error(`GAGAL: folder ${MEDIA_DIR} tidak ada.`);
    process.exit(1);
  }

  const files = fs.readdirSync(MEDIA_DIR);
  console.log(`Project : ${url}\nBucket  : ${bucket}\nFile    : ${files.length}\n`);

  let ok = 0;
  const failed = [];
  for (const name of files) {
    const body = fs.readFileSync(path.join(MEDIA_DIR, name));
    const target = `${url}/storage/v1/object/${bucket}/${encodeURIComponent(name)}`;
    try {
      const res = await fetch(target, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": MIME[path.extname(name).toLowerCase()] || "application/octet-stream",
          "x-upsert": "true",
          "cache-control": "max-age=3600",
        },
        body,
      });
      const text = await res.text();
      if (res.ok) {
        ok++;
        console.log(`  ok   ${name} (${body.length} byte)`);
      } else {
        failed.push(name);
        console.log(`  GAGAL ${name} -> HTTP ${res.status} ${text.slice(0, 140)}`);
      }
    } catch (e) {
      failed.push(name);
      console.log(`  GAGAL ${name} -> ${e.message}`);
    }
  }

  console.log(`\nBerhasil: ${ok}/${files.length}`);
  if (failed.length) {
    console.log("Gagal:", failed.join(", "));
    console.log(
      "Tips: pastikan recovery/seed.sql sudah dijalankan (bucket + policy anon) " +
        "atau gunakan SUPABASE_SERVICE_ROLE_KEY."
    );
  }
}

main();