/**
 * Build produksi untuk situs live (DomaiNesia).
 *
 * Masalah yang dicegah: `.env.local` (mode dev) menang atas `.env.production`
 * saat `next build`, sehingga nilai dev seperti
 * `NEXT_PUBLIC_UPLOAD_ENDPOINT=http://127.0.0.1:8080/api/upload.php` bisa
 * tersemat permanen ke `out/`.
 *
 * Skrip ini memuat `.env.production` ke `process.env` SEBELUM memanggil
 * `npm run build` (test + typecheck + next build), karena variabel lingkungan
 * yang sudah ada menang atas semua berkas `.env*` Next. Setelah build sukses,
 * isi `out/` dibungkus menjadi `bumg-merduati-domanesia.zip` siap upload.
 *
 * Pemakaian:
 *   npm run build:prod
 */
import { spawnSync } from "node:child_process";
import { existsSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";

const root = process.cwd();
const envFile = join(root, ".env.production");

if (!existsSync(envFile)) {
  console.error("❌ .env.production tidak ditemukan di root proyek.");
  process.exit(1);
}

const parsed = config({ path: envFile }).parsed || {};
// Timpa process.env agar Next tidak memakai nilai dev dari .env.local.
Object.assign(process.env, parsed);

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_UPLOAD_ENDPOINT",
  "NEXT_PUBLIC_UPLOAD_TOKEN",
];
const missing = required.filter((key) => !(process.env[key] || "").trim());
if (missing.length > 0) {
  console.error(`❌ Nilai wajib kosong di .env.production: ${missing.join(", ")}`);
  process.exit(1);
}
if (process.env.NEXT_PUBLIC_UPLOAD_ENDPOINT !== "/api/upload.php") {
  console.error(
    `❌ NEXT_PUBLIC_UPLOAD_ENDPOINT di .env.production harus "/api/upload.php" (sekarang: ${process.env.NEXT_PUBLIC_UPLOAD_ENDPOINT}).`
  );
  process.exit(1);
}

console.log(
  `▶ Build produksi dengan .env.production (site: ${process.env.NEXT_PUBLIC_SITE_URL}, upload: ${process.env.NEXT_PUBLIC_UPLOAD_ENDPOINT})`
);

const build = spawnSync("npm", ["run", "build"], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

const outDir = join(root, "out");
if (!existsSync(join(outDir, "index.html"))) {
  console.error("❌ Build selesai tetapi out/index.html tidak ada.");
  process.exit(1);
}

const zipPath = join(root, "bumg-merduati-domanesia.zip");
if (existsSync(zipPath)) rmSync(zipPath);
const zip = spawnSync("zip", ["-rq", zipPath, "."], {
  cwd: outDir,
  stdio: "inherit",
});
if (zip.status !== 0) {
  console.error(
    "⚠️ Gagal membuat zip otomatis. Buat manual: (cd out && zip -r ../bumg-merduati-domanesia.zip .)"
  );
  process.exit(zip.status ?? 1);
}

const size = statSync(zipPath).size;
console.log(
  `\n✅ Siap upload: ${zipPath} (${(size / 1024 / 1024).toFixed(1)} MB)\n   Upload ke public_html lalu Extract (Overwrite). Jangan hapus folder uploads/ di server.`
);
