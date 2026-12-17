import type { NextConfig } from "next";

// ============================================================================
//  Peringatan lingkungan saat build.
//
//  PENTING: `next build` membaca `.env.local` dan presedensinya LEBIH TINGGI
//  daripada `.env.production` (urutan: `.env.production.local` > `.env.local`
//  > `.env.production` > `.env`). Nilai NEXT_PUBLIC_* disematkan ke bundel
//  statis `out/`, jadi nilai dev yang sudah tidak valid bisa ikut ter-deploy
//  tanpa terlihat. Peringatan di bawah membuat kondisi itu berisik, bukan senyap.
// ============================================================================
const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
const forceLocal = (process.env.NEXT_PUBLIC_FORCE_LOCAL || "").trim() === "1";

const envWarnings: string[] = [];
if (!supabaseUrl || !supabaseAnonKey) {
  envWarnings.push(
    "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY kosong. " +
      "Hasil build akan berjalan dari data lokal (/public/recovery-data + localStorage) dan " +
      "panel admin tidak bisa menyimpan ke Supabase. Isi keduanya di .env.local (dev) dan " +
      ".env.production (build) lalu build ulang."
  );
} else if (forceLocal) {
  // Kombinasi paling membingungkan: kredensial cloud valid tapi situs tetap
  // menyajikan data lokal (persis kondisi yang membuat "koneksi Supabase"
  // terlihat rusak padahal hanya saklar mode lokal yang menyala).
  envWarnings.push(
    "NEXT_PUBLIC_FORCE_LOCAL=1 → Supabase cloud TERPASANG tetapi sengaja diabaikan; " +
      "semua halaman memakai data lokal. Set 0 (atau hapus barisnya) lalu build ulang bila " +
      "ingin memakai data cloud. (Saklar lama per-browser `timang-force-local` sudah tidak " +
      "dipakai; nilai bekasnya otomatis dihapus aplikasi.)"
  );
}
if (supabaseUrl && !/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(supabaseUrl)) {
  envWarnings.push(
    `NEXT_PUBLIC_SUPABASE_URL tidak lazim: "${supabaseUrl}". ` +
      "Bentuk yang benar https://<project-ref>.supabase.co tanpa garis miring di akhir."
  );
}
if (!siteUrl) {
  envWarnings.push(
    "NEXT_PUBLIC_SITE_URL belum diisi — canonical/OG/sitemap memakai default https://bumgmerduati.com."
  );
}
for (const warning of envWarnings) {
  console.warn(`\n⚠️  [bumg-merduati] ${warning}\n`);
}
if (supabaseUrl && supabaseAnonKey && !forceLocal) {
  console.log(`\n✅ [bumg-merduati] Supabase cloud aktif: ${supabaseUrl}\n`);
}

const nextConfig: NextConfig = {
  // Static export: seluruh halaman di-prerender ke `out/` (tanpa server).
  // Konsekuensi: Route Handler `src/app/api/**` TIDAK ikut ter-deploy.
  output: "export",
  // URL berakhiran "/" (mis. http://localhost:3000/berita/) ikut terlayani.
  // Tanpa ini static export hanya menulis `out/berita.html`, sehingga permintaan
  // `/berita/` di host statis apa pun mencari `out/berita/index.html` → 404.
  // Dengan trailingSlash: true setiap rute menjadi `<rute>/index.html`, dan
  // tautan internal Next ikut memakai bentuk berakhiran "/" yang sama.
  trailingSlash: true,
  reactCompiler: true,
  images: { unoptimized: true },
  // Next.js hanya menyematkan NEXT_PUBLIC_* ke bundel klien (bukan VITE_*).
  // Alias VITE_* (nama yang lazim di Vite) tetap diterima; bila keduanya diisi,
  // VITE_* diprioritaskan agar mudah dioverride lewat environment saat build.
  env: {
    NEXT_PUBLIC_UPLOAD_ENDPOINT:
      process.env.VITE_UPLOAD_ENDPOINT ||
      process.env.NEXT_PUBLIC_UPLOAD_ENDPOINT ||
      "/api/upload.php",
    NEXT_PUBLIC_UPLOAD_TOKEN:
      process.env.VITE_UPLOAD_TOKEN ||
      process.env.NEXT_PUBLIC_UPLOAD_TOKEN ||
      "",
    NEXT_PUBLIC_N8N_WEBHOOK_URL:
      process.env.VITE_N8N_WEBHOOK_URL ||
      process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL ||
      "",
    NEXT_PUBLIC_N8N_WEBHOOK_TOKEN:
      process.env.VITE_N8N_WEBHOOK_TOKEN ||
      process.env.NEXT_PUBLIC_N8N_WEBHOOK_TOKEN ||
      "",
  },
};

export default nextConfig;

