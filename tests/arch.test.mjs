// Smoke test kontrak arsitektur (node:test bawaan, tanpa dependensi):
// static export tanpa route /api mati, auth via RPC hybrid,
// migration tabel konten, dan sitemap tanpa rute 404.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(ROOT, p), "utf8");
/** Baca berkas bila ada — untuk berkas yang di-gitignore (mis. .env.local di CI). */
const srcIfExists = (p) => (existsSync(join(ROOT, p)) ? src(p) : null);

test("arsitektur: static export tanpa route /api yang mati", () => {
  const nextConfig = src("next.config.ts");
  assert.match(nextConfig, /output:\s*\"export\"/);
  assert.ok(!existsSync(join(ROOT, "src/app/api/translate/route.ts")), "route /api/translate masih ada");
  assert.ok(!existsSync(join(ROOT, "src/app/api/translate-text/route.ts")), "route /api/translate-text masih ada");
  assert.ok(!existsSync(join(ROOT, "src/lib/convertFile.ts")), "convertFile.ts (/api/convert mati) masih ada");
  const translate = src("src/lib/translate.ts");
  assert.ok(!/fetch\(\s*[\"'`]\/api\//.test(translate), "translate.ts masih mem-fetch /api/* yang mati di static export");
});

test("auth memakai RPC hybrid, bukan baca password_hash langsung", () => {
  const auth = src("src/lib/auth.ts");
  assert.match(auth, /verify_admin_login/);
  assert.ok(!auth.includes("password_hash"), "auth.ts masih menyentuh password_hash langsung");
});

test("migration tabel konten yang hilang tersedia", () => {
  assert.ok(existsSync(join(ROOT, "supabase/missing_content_tables.sql")));
  const sql = src("supabase/missing_content_tables.sql");
  for (const t of ["gallery", "capaian_stats", "intervention_areas", "contact_messages", "donation_info", "categories"]) {
    assert.ok(sql.includes(`public.${t}`), `migration kehilangan tabel ${t}`);
  }
});

test("sitemap tidak memuat rute tanpa halaman", () => {
  const sitemap = src("src/app/sitemap.ts");
  assert.ok(!sitemap.includes('"/team"'), "sitemap masih memuat /team yang tidak punya page.tsx");
});

test("generateStaticParams halaman detail memakai gabungan remote + data lokal", () => {
  const routes = [
    ["src/app/berita/[id]/page.tsx", "posts"],
    ["src/app/news/[id]/page.tsx", "posts"],
    ["src/app/program/[id]/page.tsx", "programs"],
    ["src/app/team/[id]/page.tsx", "team_members"],
  ];
  for (const [file, table] of routes) {
    const code = src(file);
    assert.match(code, /collectColumnValues/, `${file} tidak memakai src/lib/staticParams`);
    assert.ok(
      !/\[\{\s*id:\s*["']0["']\s*\}\]/.test(code),
      `${file} masih memakai placeholder id "0" saja (semua tautan detail jadi 404)`
    );
    assert.ok(
      code.includes(`collectColumnValues("${table}")`),
      `${file} tidak membaca tabel ${table}`
    );
  }
  const about = src("src/app/about/[slug]/page.tsx");
  assert.match(about, /collectColumnValues\("about_content",\s*"key"\)/);
});

test("helper param statis membaca data lokal dan menggabungkannya dengan remote", () => {
  const helper = src("src/lib/staticParams.ts");
  assert.match(helper, /["']recovery-data["']/, "helper tidak membaca public/recovery-data");
  assert.match(helper, /candidates\.push\(`\$\{table\}\.json`\)/, "konvensi <table>.json hilang");
  assert.match(helper, /await remoteColumnValues\(/, "sumber remote tidak digabung");
  assert.match(helper, /values\.add\("0"\)/, "placeholder anti-gagal-build hilang");
  // Id yang benar-benar dipakai halaman daftar harus ada di data pemulihan lokal.
  const posts = JSON.parse(
    readFileSync(join(ROOT, "public/recovery-data/posts.json"), "utf8")
  );
  const ids = posts.map((p) => String(p.id));
  assert.ok(ids.includes("16") && ids.includes("11"), `post id tidak sesuai: ${ids.join(",")}`);
});

test("static export memakai trailingSlash agar /berita/ terlayani", () => {
  assert.match(src("next.config.ts"), /trailingSlash:\s*true/);
  // Sitemap harus memakai bentuk berakhiran "/" yang sama dengan canonical.
  const sitemap = src("src/app/sitemap.ts");
  assert.match(sitemap, /path === "\/" \? "\/" : `\$\{path\}\/`/, "sitemap belum berakhiran '/'");
});

test("rute lama /dampak/wilayah-intervensi tidak diekspor sebagai halaman error", () => {
  const dampak = src("src/app/dampak/[slug]/page.tsx");
  assert.ok(
    !/slug:\s*["']wilayah-intervensi["']/.test(dampak),
    "slug redirect lama masih didaftarkan"
  );
  assert.ok(
    !/import\s*\{[^}]*\bredirect\b[^}]*\}\s*from\s*["']next\/navigation["']/.test(dampak),
    "redirect() tidak didukung pada output: export"
  );
});

test("konfigurasi koneksi Supabase terdokumentasi & bisa diverifikasi", () => {
  const example = src(".env.example");
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_FORCE_LOCAL",
  ]) {
    assert.ok(example.includes(key), `.env.example kehilangan ${key}`);
  }
  const pkg = JSON.parse(src("package.json"));
  assert.equal(pkg.scripts["check:supabase"], "node scripts/checkSupabase.mjs");
  assert.ok(existsSync(join(ROOT, "scripts/checkSupabase.mjs")), "skrip cek koneksi hilang");
});

test("peringatan build tidak lagi mengklaim host lama mati / key dicabut", () => {
  const config = src("next.config.ts");
  assert.ok(!/anon key sudah dicabut/.test(config), "peringatan lama (key dicabut) masih ada");
  assert.match(
    config,
    /NEXT_PUBLIC_FORCE_LOCAL=1 → Supabase cloud TERPASANG/,
    "peringatan FORCE_LOCAL=1 saat cloud terpasang hilang"
  );
  assert.match(config, /Supabase cloud aktif/, "konfirmasi koneksi cloud saat build hilang");
});

test("mode lokal hanya dari env; bekas saklar per-browser dibersihkan", () => {
  const flags = src("src/lib/clientFlags.ts");
  assert.match(flags, /NEXT_PUBLIC_FORCE_LOCAL === "1"/, "saklar env FORCE_LOCAL hilang");
  assert.ok(
    !/getItem\(LEGACY_BROWSER_FLAG\) === "1"/.test(flags),
    "flag per-browser masih dihormati (bisa membuat situs seolah gagal konek)"
  );
  assert.match(
    flags,
    /removeItem\(LEGACY_BROWSER_FLAG\)/,
    "bekas nilai timang-force-local tidak dibersihkan"
  );
  // `.env.local` dan `.env.production` di-gitignore (memuat kredensial), jadi di
  // CI berkas itu memang tidak ada — hanya berkas yang ada yang diperiksa.
  for (const file of [".env.local", ".env.example", ".env.production"]) {
    const text = srcIfExists(file);
    if (text === null) continue;
    assert.ok(
      !/localStorage\.setItem\("timang-force-local"/.test(text),
      `${file} masih menyuruh menyalakan saklar lama`
    );
  }
});



// ---------------------------------------------------------------------------
// Regresi SEO / UX (audit 26 Sep 2026): metadata dinamis, 404, footer global.
// ---------------------------------------------------------------------------

test("rute dinamis punya generateMetadata berbasis data (bukan judul root saja)", () => {
  const routes = [
    ["src/app/berita/[id]/page.tsx", "posts"],
    ["src/app/news/[id]/page.tsx", "posts"],
    ["src/app/program/[id]/page.tsx", "programs"],
    ["src/app/team/[id]/page.tsx", "team_members"],
  ];
  for (const [file, table] of routes) {
    const code = src(file);
    assert.match(
      code,
      /export async function generateMetadata/,
      `${file} tidak punya generateMetadata (tautan dibagikan hanya dapat judul root)`
    );
    assert.match(
      code,
      /buildRowMetadata\(/,
      `${file} tidak memakai helper src/lib/seo`
    );
    assert.ok(
      code.includes(`table: "${table}"`),
      `${file} tidak membaca tabel ${table} untuk metadata`
    );
  }
  const about = src("src/app/about/[slug]/page.tsx");
  assert.match(about, /export async function generateMetadata/);
  assert.match(about, /table: "about_content"/);

  const helper = src("src/lib/seo.ts");
  assert.match(helper, /export function staticPageMetadata/);
  assert.match(helper, /export async function buildRowMetadata/);
  assert.match(helper, /alternates:\s*{\s*canonical:\s*path\s*}/, "canonical per-halaman hilang");
});

test("helper metadata memakai pembacaan baris remote + lokal", () => {
  const helper = src("src/lib/staticParams.ts");
  assert.match(
    helper,
    /export async function findLocalOrRemoteRow/,
    "findLocalOrRemoteRow hilang — generateMetadata tidak bisa membaca data"
  );
  assert.match(helper, /readLocalRows\(table\)/, "fallback lokal tidak dibaca");
});

test("halaman 404 global tersedia", () => {
  const notFound = src("src/app/not-found.tsx");
  assert.match(notFound, /export default function NotFound/);
  assert.match(notFound, /href="\/"/, "not-found tidak punya tautan kembali ke beranda");
});

test("footer dipasang global di root layout (bukan hanya beranda)", () => {
  assert.ok(
    existsSync(join(ROOT, "src/components/Footer.tsx")),
    "src/components/Footer.tsx hilang"
  );
  const layout = src("src/app/layout.tsx");
  assert.match(layout, /import Footer from ["']@\/components\/Footer["']/);
  assert.match(layout, /<Footer \/>/, "Footer tidak dirender di root layout");
  // Footer hanya boleh dipasang di layout — jangan dobel di halaman beranda.
  const home = src("src/app/page.tsx");
  assert.ok(!home.includes("<Footer"), "footer terpasang ganda di beranda");
});

test("rute placeholder tidak lagi menyalin halaman beranda", () => {
  const struktur = src("src/app/struktur-organisasi/page.tsx");
  assert.ok(
    !struktur.includes("HeroSection"),
    "/struktur-organisasi masih berupa salinan beranda"
  );
  assert.match(struktur, /export const metadata/, "/struktur-organisasi tanpa metadata");
  const transparansi = src("src/app/transparansi/page.tsx");
  assert.ok(
    !transparansi.includes("hero_slides"),
    "/transparansi masih menampilkan hero slideshow (bukan isi transparansi)"
  );
  assert.match(transparansi, /export const metadata/, "/transparansi tanpa metadata");
});

test("halaman publik utama punya server wrapper metadata (client page dipecah)", () => {
  const wrappers = [
    ["src/app/berita/page.tsx", "/berita/"],
    ["src/app/program/page.tsx", "/program/"],
    ["src/app/donasi/page.tsx", "/donasi/"],
    ["src/app/galeri/page.tsx", "/galeri/"],
    ["src/app/kontak/page.tsx", "/kontak/"],
    ["src/app/tentang/page.tsx", "/tentang/"],
    ["src/app/dampak/page.tsx", "/dampak/"],
  ];
  for (const [file, canonical] of wrappers) {
    const code = src(file);
    assert.match(code, /export const metadata/, `${file} tidak punya export metadata`);
    assert.match(code, /staticPageMetadata|buildRowMetadata/, `${file} tidak memakai helper seo`);
    assert.ok(code.includes(`"${canonical}"`), `${file} canonical bukan ${canonical}`);
    assert.ok(
      !/"use client"/.test(code),
      `${file} masih client component — metadata tidak akan diekspor`
    );
  }
  // Halaman login tidak boleh diindeks mesin pencari.
  assert.match(src("src/app/login/page.tsx"), /robots:\s*{\s*index:\s*false/);
});

test("gambar publik memakai loading lazy + decoding async (Core Web Vitals)", () => {
  const files = [
    "src/app/galeri/GalleryPageClient.tsx",
    "src/app/donasi/DonasiPageClient.tsx",
    "src/app/inisiatif/InisiatifPageClient.tsx",
    "src/app/news/NewsPageClient.tsx",
    "src/app/tentang-kami/TentangKamiPageClient.tsx",
    "src/app/about/program/AboutProgramPageClient.tsx",
    "src/components/home/ProgramsSection.tsx",
    "src/components/home/TeamSection.tsx",
    "src/components/home/PartnersSection.tsx",
    "src/components/home/PendekatanSection.tsx",
  ];
  for (const file of files) {
    const code = src(file);
    const imgCount = (code.match(/<img/g) || []).length;
    const lazyCount = (code.match(/loading="lazy"/g) || []).length;
    assert.ok(
      imgCount > 0 && lazyCount >= imgCount,
      `${file}: ${imgCount} tag <img> tapi hanya ${lazyCount} loading="lazy"`
    );
  }
});

// ---------------------------------------------------------------------------
// Opsi A audit performa: kompresi/resize gambar di klien saat admin upload.
// ---------------------------------------------------------------------------

test("upload gambar admin dikompres di klien sebelum masuk storage", () => {
  const util = src("src/lib/optimizeImage.ts");
  assert.match(util, /export async function optimizeImage/);
  assert.match(util, /createImageBitmap/, "resize via canvas tidak ada");
  assert.match(util, /image\/webp/, "encoding WebP hilang");
  // PNG bertransparansi tidak boleh dipaksa ke JPEG (alpha rusak → latar hitam).
  assert.match(util, /if \(type === "image\/png"\) return file;/);
  // File kecil dilewatkan; kegagalan apa pun mengembalikan file asli.
  assert.match(util, /file\.size <= SKIP_BELOW_BYTES\) return file;/);
  assert.match(util, /export function skipOptimization/);

  // Helper terpusat memakai optimasi, dengan saklar mati untuk QRIS.
  const uploadMedia = src("src/lib/uploadMedia.ts");
  assert.match(uploadMedia, /optimizeImage\(file\)/);
  assert.match(uploadMedia, /options\?\.optimize === false/);

  const admin = src("src/app/admin/page.tsx");
  assert.match(admin, /await optimizeImage\(file\)/, "uploadMedia admin tidak mengompres");
  assert.match(
    admin,
    /uploadMedia\(qrisFile,\s*false\)/,
    "QRIS harus diunggah tanpa kompresi agar tetap bisa dipindai"
  );

  // Upload langsung di manager juga dikompres.
  for (const file of [
    "src/components/admin/ProgramManager.tsx",
    "src/components/admin/InitiativesManager.tsx",
  ]) {
    assert.ok(
      src(file).includes("optimizeImage("),
      `${file} meng-upload gambar tanpa kompresi`
    );
  }

  // Logo merek sengaja dilewatkan (kompatibel bila aturan berubah → wajib komentar).
  const logo = src("src/components/admin/LogoManager.tsx");
  assert.ok(
    !logo.includes("optimizeImage("),
    "LogoManager tiba-tiba mengompres logo — hapus/tinjau komentar justifikasinya"
  );
});

test("tautan LinkedIn menuju halaman perusahaan, bukan awalan /in/ yang dipaku", () => {
  const helper = src("src/lib/socialLinks.ts");
  assert.match(helper, /export function linkedInUrl/, "helper linkedInUrl hilang");
  assert.match(
    helper,
    /linkedin\.com\/company\//,
    "helper tidak membentuk URL /company/ untuk halaman perusahaan"
  );
  for (const file of [
    "src/components/home/ContactSection.tsx",
    "src/app/kontak/KontakPageClient.tsx",
  ]) {
    const code = src(file);
    assert.match(code, /linkedInUrl\(/, `${file} tidak memakai helper linkedInUrl`);
    assert.ok(
      !/linkedin\.com\/in\//.test(code),
      `${file} masih memaku awalan /in/ sehingga nilai 'company/…' jadi tautan salah`
    );
  }
});


