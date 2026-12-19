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

test("endpoint AI berita PHP memakai konfigurasi server-side dan Gemini", () => {
  const php = src("public/api/generate-news.php");
  assert.match(php, /bumg-ai-config\.php/);
  assert.match(php, /generativelanguage\.googleapis\.com/);
  assert.match(php, /x-goog-api-key/);
  assert.match(php, /HTTP_X_WEBHOOK_TOKEN/);
  assert.match(php, /'post'\s*=>\s*array\(/);
  assert.ok(!/AIza[0-9A-Za-z_-]{20,}/.test(php), "API key Gemini tidak boleh tertanam di repo");
  assert.match(src("docs/BERITA-AI-PHP.md"), /api\/generate-news\.php/);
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

test("form berita Mode Otomatis menyimpan, mengedit, dan menghapus draft lokal", () => {
  const form = src("src/components/admin/NewsAiForm.tsx");
  const draft = src("src/lib/newsDraft.ts");
  assert.match(form, /loadNewsDrafts/);
  assert.match(form, /upsertNewsDraft/);
  assert.match(form, /removeNewsDraft/);
  assert.match(form, /loadNewsDraftFiles/);
  assert.match(form, /saveNewsDraftFiles/);
  assert.match(form, /handleEditDraft/);
  assert.match(form, /handleDeleteDraft/);
  assert.match(form, /Draft Tersimpan/);
  assert.match(form, /"Edit"/);
  assert.match(form, /Hapus\s*<\/button>/, "tombol hapus draft per item hilang");
  assert.match(draft, /localStorage/);
  assert.match(draft, /indexedDB/);
  assert.match(draft, /createNewsDraftId/);
  // Draft murni lokal: tidak mengimpor/menulis ke Supabase.
  assert.ok(
    !/supabaseClient|\.from\(\s*["']posts["']\s*\)/i.test(draft),
    "helper draft tidak boleh memanggil Supabase"
  );
});

test("berita baru tanpa rebuild memakai halaman detail berbasis query", () => {
  // Static export tidak bisa membuat /berita/<id>/ untuk id yang dibuat setelah
  // build. Tautan daftar/beranda harus memakai /berita/detail/?id=...
  assert.ok(existsSync(join(ROOT, "src/app/berita/detail/page.tsx")), "halaman /berita/detail hilang");
  assert.ok(existsSync(join(ROOT, "src/app/news/detail/page.tsx")), "halaman /news/detail hilang");
  assert.match(src("src/app/berita/detail/BeritaDetailQuery.tsx"), /useSearchParams/);
  assert.match(src("src/app/news/detail/NewsDetailQuery.tsx"), /useSearchParams/);

  for (const file of [
    "src/app/berita/BeritaPageClient.tsx",
    "src/app/berita/[id]/BeritaDetailClient.tsx",
    "src/components/home/NewsSection.tsx",
  ]) {
    assert.match(src(file), /\/berita\/detail\/\?id=\$\{/, `${file} masih menautkan /berita/<id>/`);
  }
  const newsPage = src("src/app/news/NewsPageClient.tsx");
  assert.ok(!/href=\{`\/news\/\$\{/.test(newsPage), "NewsPageClient masih menautkan /news/<id>/");

  // Hosting Apache mengarahkan URL path lama yang belum diekspor ke rute query.
  const htaccess = src("public/.htaccess");
  assert.match(htaccess, /RewriteRule \^berita\/\(\[0-9\]\+\)\/\?\$ \/berita\/detail\/\?id=\$1/);
  assert.match(htaccess, /RewriteRule \^news\/\(\[0-9\]\+\)\/\?\$ \/news\/detail\/\?id=\$1/);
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

test("tombol login admin tidak tampil di halaman publik", () => {
  const button = src("src/components/AdminFloatingButton.tsx");
  // Tanpa sesi: tidak merender tautan apa pun (termasuk /login).
  assert.match(button, /if \(!session\)\s*\{\s*return null;/);
  assert.ok(!button.includes('href="/login"'), "tombol Login publik masih ada");
  // Dengan sesi: tetap ada pintasan ke panel admin.
  assert.ok(button.includes('href="/admin"'), "pintasan Panel Admin hilang");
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
  assert.match(uploadMedia, /new FormData\(\)/, "upload hosting harus memakai FormData");
  assert.match(uploadMedia, /X-Upload-Token/, "token upload hosting tidak dikirim");
  assert.match(uploadMedia, /\/api\/upload\.php/, "endpoint upload hosting tidak dipakai");
  assert.match(uploadMedia, /supabase\.storage\.from\(bucket\)\.upload/, "fallback Supabase hilang");

  const admin = src("src/app/admin/page.tsx");
  assert.match(admin, /import \{[^}]*uploadMedia[^}]*\} from "@\/lib\/uploadMedia"/, "admin tidak memakai helper upload terpusat");
  assert.ok(
    !admin.includes('supabase.storage.from("media").upload'),
    "admin masih upload gambar langsung ke Supabase Storage"
  );
  assert.match(
    admin,
    /uploadMedia\(qrisFile,\s*"media",\s*\{ optimize: false \}\)/,
    "QRIS harus diunggah tanpa kompresi agar tetap bisa dipindai"
  );

  // Upload di manager memakai helper terpusat (kompresi + endpoint hosting).
  for (const file of [
    "src/components/admin/ProgramManager.tsx",
    "src/components/admin/InitiativesManager.tsx",
    "src/components/admin/LogoManager.tsx",
  ]) {
    assert.ok(
      src(file).includes("uploadMedia("),
      `${file} belum memakai helper uploadMedia`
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



test("modul layanan & UMKM publik punya halaman nyata dan masuk sitemap", () => {
  for (const route of ["src/app/umkm/page.tsx", "src/app/layanan/page.tsx"]) {
    assert.ok(existsSync(join(ROOT, route)), `halaman ${route} hilang`);
  }
  const sitemap = src("src/app/sitemap.ts");
  for (const path of ['"/umkm"', '"/layanan"']) {
    assert.ok(sitemap.includes(path), `sitemap kehilangan ${path}`);
  }
  // Direktori publik tidak boleh mengambil NIK.
  const umkm = src("src/app/umkm/UmkmDirectoryClient.tsx");
  assert.ok(!umkm.includes("nik"), "direktori UMKM publik menampilkan/meminta NIK");
  // Form publik benar-benar menulis ke tabel database.
  assert.match(src("src/app/layanan/LayananPageClient.tsx"), /from\("service_requests"\)\.insert/);
  assert.match(src("src/app/layanan/LayananPageClient.tsx"), /from\("complaints"\)\.insert/);
});

test("Tahap 4 Smart Waste: skema, UI, dan RBAC tersedia", () => {
  assert.ok(existsSync(join(ROOT, "supabase/tahap4_bumg_digital.sql")), "migration Tahap 4 hilang");
  const sql = src("supabase/tahap4_bumg_digital.sql");
  for (const t of [
    "waste_customers",
    "waste_officers",
    "waste_schedules",
    "waste_transactions",
    "waste_bank",
    "waste_bank_records",
  ]) {
    assert.ok(sql.includes(`public.${t}`), `Tahap 4 kehilangan tabel ${t}`);
    assert.ok(sql.includes(`alter table public.${t} enable row level security`), `RLS ${t} belum diaktifkan`);
  }
  const ui = src("src/components/admin/BumgStageFourManager.tsx");
  for (const section of ["waste_customers", "waste_officers", "waste_schedules", "waste_payments", "waste_bank"]) {
    assert.ok(ui.includes(`"${section}"`), `UI Tahap 4 kehilangan section ${section}`);
  }
  assert.match(ui, /logAudit\(/, "UI Tahap 4 tidak mencatat audit log");
  const guard = src("src/lib/rbacGuard.ts");
  for (const t of ["waste_customers", "waste_officers", "waste_schedules", "waste_transactions", "waste_bank", "waste_bank_records"]) {
    assert.ok(guard.includes(`${t}:`), `TABLE_MODULES kehilangan ${t}`);
  }
});

test("profil BUMG, pengumuman, dan unit usaha tampil publik", () => {
  for (const route of [
    "src/app/profil-bumg/page.tsx",
    "src/app/pengumuman/page.tsx",
    "src/app/unit-usaha/page.tsx",
  ]) {
    assert.ok(existsSync(join(ROOT, route)), `halaman ${route} hilang`);
  }
  const sitemap = src("src/app/sitemap.ts");
  for (const path of ['"/profil-bumg"', '"/pengumuman"', '"/unit-usaha"']) {
    assert.ok(sitemap.includes(path), `sitemap kehilangan ${path}`);
  }
  assert.match(src("src/app/profil-bumg/ProfilBumgClient.tsx"), /from\("bumg_profile"\)/);
  assert.match(src("src/app/pengumuman/PengumumanClient.tsx"), /from\("announcements"\)/);
  // Struktur organisasi memakai pengurus BUMG, dengan fallback tim lama.
  const struktur = src("src/app/struktur-organisasi/StrukturOrganisasiClient.tsx");
  assert.match(struktur, /from\("bumg_management"\)/);
  assert.match(struktur, /from\("team_members"\)/);
});

test("Tahap 5 Dana & M&E: skema, UI, dan ekspor tersedia", () => {
  assert.ok(existsSync(join(ROOT, "supabase/tahap5_bumg_digital.sql")), "migration Tahap 5 hilang");
  const sql = src("supabase/tahap5_bumg_digital.sql");
  for (const t of [
    "donors",
    "donation_payments",
    "donation_allocations",
    "performance_indicators",
    "performance_realizations",
    "performance_evaluations",
  ]) {
    assert.ok(sql.includes(`public.${t}`), `Tahap 5 kehilangan tabel ${t}`);
    assert.ok(sql.includes(`alter table public.${t} enable row level security`), `RLS ${t} belum aktif`);
  }
  const ui = src("src/components/admin/BumgStageFiveManager.tsx");
  for (const table of ["donors", "donation_payments", "donation_allocations", "performance_indicators", "performance_realizations", "performance_evaluations"]) {
    assert.ok(ui.includes(`from("${table}")`), `UI Tahap 5 tidak membaca ${table}`);
  }
  assert.match(ui, /exportToExcel\(/, "UI Tahap 5 tidak punya ekspor Excel");
  assert.match(ui, /exportToPdf\(/, "UI Tahap 5 tidak punya ekspor PDF");
  assert.match(ui, /logAudit\(/, "UI Tahap 5 tidak mencatat audit log");
});

test("keamanan: RLS ketat, header token, dan jembatan Supabase Auth", () => {
  const rls = src("supabase/rls_hardening_bumg.sql");
  assert.match(rls, /timang_request_can/);
  assert.match(rls, /x-bumg-token/);
  assert.match(rls, /customers/);
  assert.match(rls, /_select/);
  assert.match(rls, /public_unit_finance/);
  // Jangan biarkan policy serba-boleh untuk data pelanggan.
  assert.ok(!/customers_admin_all[\s\S]{0,120}using \(true\)/.test(rls), "customers masih using (true)");
  // Policy `for all` dari rbac.sql harus dibuang, termasuk untuk tabel izin.
  for (const p of ["rbac_users_admin_all", "rbac_roles_admin_all", "rbac_permissions_admin_all"]) {
    assert.ok(rls.includes(`drop policy if exists "${p}"`), `policy ${p} tidak dibuang`);
  }
  assert.ok(
    !/rbac_permissions_admin_all[\s\S]{0,160}using \(true\)/.test(rls),
    "rbac_permissions masih using (true)"
  );
  const base = src("src/lib/clientBase.ts");
  assert.match(base, /x-bumg-token/);
  assert.match(base, /NEXT_PUBLIC_BUMG_AUTH_MODE/);
  assert.ok(existsSync(join(ROOT, "supabase/auth_bridge.sql")), "auth_bridge.sql hilang");
  const auth = src("src/lib/auth.ts");
  assert.match(auth, /bumg_auth_issue_session/);
  assert.match(auth, /signInWithPassword/);
  // Halaman publik tidak boleh lagi membaca transaksi mentah.
  const unitPage = src("src/app/unit-usaha/UnitUsahaClient.tsx");
  assert.ok(!unitPage.includes('from("financial_transactions")'), "unit usaha masih membaca transaksi mentah");
  assert.match(unitPage, /public_unit_finance/);
});

test("ekspor Excel/PDF memakai dynamic import agar bundel tidak membengkak", () => {
  const exp = src("src/lib/exportData.ts");
  assert.match(exp, /await import\("xlsx"\)/);
  assert.match(exp, /await import\("jspdf"\)/);
  assert.match(exp, /await import\("jspdf-autotable"\)/);
});

test("bundel SQL siap-tempel berisi semua migrasi dalam urutan benar", () => {
  const order = [
    "rbac.sql",
    "rbac_hardening.sql",
    "tahap1_bumg_digital.sql",
    "tahap2_bumg_digital.sql",
    "tahap3_bumg_digital.sql",
    "tahap4_bumg_digital.sql",
    "tahap5_bumg_digital.sql",
    "rls_hardening_bumg.sql",
  ];
  for (const file of ["RUN-ALL-BUMG.sql", "RUN-ALL-BUMG-AUTH.sql"]) {
    assert.ok(existsSync(join(ROOT, "supabase", file)), `bundel ${file} hilang`);
    const bundle = src(`supabase/${file}`);
    let last = -1;
    for (const name of order) {
      const marker = bundle.indexOf("-- ## [", last + 1);
      assert.ok(marker > last, `${file}: urutan bagian rusak`);
      const lineEnd = bundle.indexOf("\n", marker);
      const header = bundle.slice(marker, lineEnd);
      assert.ok(header.includes(`supabase/${name}`), `${file}: bagian ${name} tidak sesuai urutan`);
      last = marker;
    }
    // Bagian keamanan harus menjadi bagian wajib terakhir.
    assert.ok(bundle.includes('drop policy if exists "rbac_permissions_admin_all"'));
    assert.ok(bundle.includes("timang_request_can"));
    // Tidak boleh ada baris non-komentar di luar SQL (mis. pemisah `####`).
    const bad = bundle.split("\n").findIndex((line) => line.startsWith("#"));
    assert.ok(bad === -1, `${file}: baris ${bad + 1} bukan komentar SQL`);
  }
  const auth = src("supabase/RUN-ALL-BUMG-AUTH.sql");
  assert.ok(auth.includes("supabase/auth_bridge.sql"), "bundel AUTH tidak memuat auth_bridge");
});

test("CONTENT-BOOTSTRAP-MINIMAL menyiapkan tabel konten kosong + re-apply hardening", () => {
  const sql = src("supabase/CONTENT-BOOTSTRAP-MINIMAL.sql");
  for (const t of [
    "posts", "tags", "post_tags", "team_members", "partners", "hero_slides",
    "about_content", "approach_items", "company_info", "site_settings", "stats",
    "work_area_highlights", "initiatives", "map_layers",
  ]) {
    assert.ok(sql.includes(`public.${t}`), `content bootstrap kehilangan ${t}`);
  }
  assert.ok(!sql.includes("insert into public.team_members"), "bootstrap tidak boleh insert data");
});

test("regression admin audit: error checks, tags, map search, stats, documents, realization", () => {
  const admin = src("src/app/admin/page.tsx");
  const intervention = src("src/components/admin/InterventionManager.tsx");
  const mapCanvas = src("src/components/admin/AdminInterventionMapCanvas.tsx");
  const stats = src("src/components/admin/StatsManager.tsx");
  const posts = src("src/components/admin/PostsManager.tsx");
  const documents = src("src/components/admin/BumgTahapOneManager.tsx");
  const stageFive = src("src/components/admin/BumgStageFiveManager.tsx");

  // Noop/success palsu
  assert.ok(!mapCanvas.includes("<AdminSearchHandler onSearchResult={() => {}}"), "noop search handler");
  assert.match(mapCanvas, /onSearchResult=\{\(newLat, newLng\) => onLocationChange\(newLat, newLng\)\}/);
  assert.ok(!/if \(!stats\) return;/.test(stats), "stats form tersembunyi bila kosong");
  assert.match(stats, /\.maybeSingle\(\)/);
  assert.match(stats, /realClient[\s\S]{0,400}remoteRows\.length|remoteRows && remoteRows\.length/);

  // Returned { error } diperiksa
  assert.match(admin, /from\("intervention_areas"\)\.update\(payload\)[\s\S]{0,200}if \(error\) throw error/);
  assert.match(admin, /from\("intervention_areas"\)\.insert\(\[payload\]\)[\s\S]{0,120}if \(error\) throw error/);
  assert.match(admin, /from\("partners"\)\.update\(payload\)[\s\S]{0,200}if \(error\) throw error/);
  assert.match(admin, /from\("partners"\)\.insert\(\[payload\]\)[\s\S]{0,120}if \(error\) throw error/);
  assert.match(admin, /mergeSelectedTags\(savedPostId, postTagIds\)/);
  assert.match(admin, /mergeSelectedTags[\s\S]{0,1800}from\("post_tags"\)[\s\S]{0,300}if \(error\) throw error/);

  // Tag terpilih + kredit berita
  assert.match(posts, /value=\{postCredit\}/);
  assert.ok(!posts.includes("value={editingPostId !== null ? currentPostCredit : postCredit}"));

  // BUMG dokumen lembaga
  for (const field of ["documentFile", "documentNumber", "documentDate", "documentDescription", "file_url", "document_number", "document_date", "description"]) {
    assert.ok(documents.includes(field), `documents bootstrap/UI kehilangan ${field}`);
  }
  assert.match(documents, /storage\.from\("media"\)\.upload\(storagePath, documentFile\)/);

  // Edit realisasi memakai id baris, bukan upsert period
  assert.match(stageFive, /editingRealizationId[\s\S]{0,300}\.eq\("id", editingRealizationId\)/);
  assert.match(stageFive, /editRealization\(i\.id, r\.id, r\.period, r\.value, r\.note\)/);

  // intervention prop chain tetap terhubung
  assert.match(intervention, /onLocationChange=\{\(newLat, newLng\)/);
});

test("Hero Slideshow bisa mengosongkan foto + migrasi recovered-data", () => {
  const admin = src("src/app/admin/page.tsx");
  const manager = src("src/components/admin/HeroSlidesManager.tsx");
  const hero = src("src/components/home/HeroSection.tsx");

  assert.match(manager, /Kosongkan Foto/);
  assert.match(manager, /handleClearPhoto/);
  assert.ok(!manager.includes("() => {}"), "noop tersisa di HeroSlidesManager");

  assert.match(admin, /async function persistSlide\(image_url: string\)/);
  assert.match(admin, /remoteRows[\s\S]{0,250}\.from\("hero_slides"\)[\s\S]{0,120}\.update\(payload\)/);
  assert.match(admin, /migrasi[\s\S]{0,500}from\("hero_slides"\)\.insert|from\("hero_slides"\)\.insert\(\[payload\]\)/);
  assert.match(admin, /persistSlide\(""\)/);
  assert.match(admin, /image_url="";[\s\S]{0,100}field lain dipertahankan|persistSlide\(""\)/);

  // Slide aktif tanpa image_url tetap tampil + placeholder, tidak disaring keluar/fallback.
  assert.ok(!/image_url[\s\S]{0,120}trim\(\) !== ""/.test(hero), "slide tanpa foto disaring keluar");
  assert.match(hero, /!slide\.image_url \|\| imageFailed/);
});

test("Hero slideshow memakai foto Galeri tanpa unggah ulang", () => {
  const admin = src("src/app/admin/page.tsx");
  const manager = src("src/components/admin/HeroSlidesManager.tsx");
  const hero = src("src/components/home/HeroSection.tsx");

  // Panel slide bisa memilih foto galeri + tombol tambah semua.
  assert.match(manager, /onAddFromGallery/);
  assert.match(manager, /onAddAllFromGallery/);
  assert.match(manager, /Tambah semua ke slideshow/);
  assert.match(manager, /Foto Galeri/);

  // Handler admin menautkan galeri ke hero_slides (tanpa uploadMedia).
  assert.match(admin, /handleAddSlideFromGallery[\s\S]{0,1200}from\("hero_slides"\)\.insert/);
  assert.match(admin, /handleAddAllFromGallery[\s\S]{0,1600}from\("hero_slides"\)\.insert\(rows\)/);
  assert.ok(
    !/handleAddSlideFromGallery[\s\S]{0,800}uploadMedia/.test(admin),
    "slide dari galeri tidak boleh mengunggah ulang foto"
  );

  // Menghapus foto galeri ikut melepas slide yang memakainya.
  assert.match(admin, /handleDelete[\s\S]{0,700}from\("gallery"\)[\s\S]{0,500}from\("hero_slides"\)\.delete\(\)\.eq\("image_url"/);

  // Hero memakai galeri sebagai cadangan bila belum ada slide berfoto.
  assert.match(hero, /from\("gallery"\)/);
});

test("4. Berita & Galeri: Kosongkan Foto terhubung DB + recovered-data + remote check", () => {
  const admin = src("src/app/admin/page.tsx");
  const gallery = src("src/components/admin/GalleryManager.tsx");
  const posts = src("src/components/admin/PostsManager.tsx");

  assert.match(gallery, /Kosongkan Foto/);
  assert.match(gallery, /handleClearGalleryPhoto/);
  assert.match(posts, /Kosongkan Semua Media/);
  assert.match(posts, /handleClearPostPhoto/);

  assert.match(admin, /persistGallery[\s\S]{0,3000}realClient[\s\S]{0,300}from\("gallery"\)/);
  assert.match(admin, /persistGallery[\s\S]{0,3500}from\("gallery"\)\.insert\(\[payload\]\)/);
  assert.match(admin, /handleClearGalleryPhoto[\s\S]{0,800}persistGallery\(""\)/);
  assert.match(admin, /handleClearPostPhoto[\s\S]{0,2000}image_url: null/);
  assert.match(admin, /handleClearPostPhoto[\s\S]{0,2400}image_url: null[\s\S]{0,1600}mergeSelectedTags/);
  assert.match(admin, /handleClearPostPhoto[\s\S]{0,4000}setExistingPostMedia\(\[\]\)/);
});

test("admin redesign: shell + reusable table + dashboard + responsive scope", () => {
  const admin = src("src/app/admin/page.tsx");
  const table = src("src/components/admin/AdminTable.tsx");
  const tag = src("src/components/admin/TagManager.tsx");
  const messages = src("src/components/admin/MessagesManager.tsx");
  const capaian = src("src/components/admin/CapaianManager.tsx");
  const css = src("src/app/admin/admin.css");

  assert.ok(existsSync(join(ROOT, "src/components/admin/AdminTable.tsx")));
  assert.match(admin, /import "\.\/admin\.css"/);
  assert.match(admin, /admin-panel/);
  assert.match(admin, /admin-sidebar/);
  assert.match(admin, /admin-header/);
  assert.match(admin, /admin-breadcrumb/);
  assert.match(admin, /admin-search/);
  assert.match(admin, /admin-notifications-wrap/);
  assert.match(admin, /admin-profile-wrap/);
  assert.match(admin, /sidebarCollapsed/);
  assert.match(admin, /renderedMenuGroups/);
  assert.match(admin, /openGroups/);
  assert.match(admin, /admin-toasts/);
  assert.match(admin, /AdminSpinner/);
  assert.match(admin, /case "dashboard"[\s\S]{0,100}BumgDashboard/);
  assert.match(admin, /key: "dashboard", label: "Dashboard"/);
  assert.match(admin, /renderContent\(\)/);

  for (const feature of ["query", "sortKey", "sortDirection", "currentPage", "pageCount", "expanded", "exportData", "renderDetail", "onAdd", "onEdit", "onDelete", "AdminEmptyState", "AdminSpinner"]) {
    assert.ok(table.includes(feature), `AdminTable kehilangan ${feature}`);
  }
  assert.match(tag, /AdminTable/);
  assert.match(messages, /AdminTable/);
  assert.match(capaian, /AdminTable/);

  assert.match(css, /font-family: Inter, "Plus Jakarta Sans"/);
  assert.match(css, /--admin-navy/);
  assert.match(css, /@media \(max-width: 767px\)/);
  assert.match(css, /@media \(max-width: 1023px\)/);
  assert.match(css, /@media \(min-width: 1024px\)/);
  assert.match(css, /prefers-reduced-motion/);
});

test("menu mobile Navbar tampil dan terbaca (bukan teks putih di latar putih)", () => {
  const navbar = src("src/components/Navbar.tsx");
  // Tautan langsung (Berita/Galeri/Kontak) harus block agar tidak menempel satu baris.
  assert.match(navbar, /block w-full rounded-lg px-3 py-2 text-sm font-medium/);
  // Submenu mobile: kontainer dengan border kiri + teks gelap di latar putih.
  assert.match(navbar, /relative ml-3 mt-1 space-y-0\.5 border-l-2 border-slate-200 pl-2/);
  assert.match(navbar, /isMobile\s*\n\s*\? isActive\s*\n\s*\? "bg-\[#E6F2FB\] font-semibold text-\[#0A2540\]"/);
  // Klik di dalam menu mobile tidak boleh dianggap "klik di luar" — kalau tidak,
  // submenu tertutup saat mousedown dan tautannya tidak pernah menerima click.
  assert.match(navbar, /const mobileMenuRef = useRef<HTMLDivElement>\(null\)/);
  assert.match(navbar, /insideMobile = mobileMenuRef\.current\?\.contains\(target\)/);
  assert.match(navbar, /ref=\{mobileMenuRef\}/);
  assert.ok(
    !/isMobile\s*\?\s*"relative pl-4 mt-1/.test(navbar),
    "submenu mobile masih memakai kontainer lama tanpa warna latar"
  );
});

test("menu publik terhubung + contact_messages + monitoring evaluasi publik aman", () => {
  const navbar = src("src/components/Navbar.tsx");
  const footer = src("src/components/Footer.tsx");
  const sitemap = src("src/app/sitemap.ts");
  const contact = src("src/components/ContactMessageForm.tsx");
  const kontak = src("src/app/kontak/KontakPageClient.tsx");
  const monitoring = src("src/app/monitoring/MonitoringClient.tsx");
  const sql = src("supabase/public_monitoring.sql");
  const profil = src("src/app/profil-bumg/ProfilBumgClient.tsx");

  // Menu + route rekomendasi
  for (const href of ["/profil-bumg#dokumen-publik", "/monitoring", "/donasi", "/pengumuman", "/unit-usaha", "/layanan", "/umkm", "/donasi"]) {
    assert.ok(navbar.includes(`href: "${href}"`), `navbar kehilangan ${href}`);
  }
  assert.match(footer, /\/monitoring/);
  assert.match(footer, /\/profil-bumg#dokumen-publik/);
  assert.match(sitemap, /\["\/monitoring"/);
  assert.ok(existsSync(join(ROOT, "src/app/monitoring/page.tsx")));
  assert.match(profil, /id="dokumen-publik"/);

  // Kontak publik → contact_messages + error checking
  assert.match(kontak, /ContactMessageForm/);
  assert.match(contact, /from\("contact_messages"\)\.insert/);
  for (const field of ["sender_name", "email", "subject", "message"]) assert.ok(contact.includes(field));
  assert.match(contact, /if \(error\) throw error/);
  assert.match(contact, /result\.ok/);
  assert.match(contact, /Gagal mengirim pesan/);

  // M&E publik hanya view kolom aman
  for (const table of ["public_performance_indicators", "public_performance_realizations", "public_performance_evaluations"]) {
    assert.ok(monitoring.includes(`.from("${table}")`));
    assert.ok(sql.includes(`public.${table}`));
    assert.ok(sql.includes(`grant select on public.${table} to anon, authenticated`));
  }
  for (const forbidden of ["proof_url", "evaluated_by", "note", "old_data", "new_data", "password"]) {
    // Catatan komentar boleh menyebut nama; view itself tidak boleh select field.
    const viewBlocks = sql.slice(sql.indexOf("create or replace view public.public_performance_indicators"));
    assert.ok(!new RegExp(`^\\s+${forbidden},`, "m").test(viewBlocks), `public view menyebut field ${forbidden}`);
  }
  assert.ok(!sql.includes("create policy performance_indicators_public_read"));
  assert.ok(!sql.includes("create policy performance_realizations_public_read"));
  assert.ok(!sql.includes("create policy performance_evaluations_public_read"));
  assert.ok(!monitoring.includes("evaluated_by"));
  assert.ok(!monitoring.includes("proof_url"));
  // Hanya modul publik + tabel existing; no Smart Waste
  assert.ok(!navbar.includes('href: "/sampah"'));
});

test("Wilayah Intervensi + statistik memakai Jurong + 5 pilihan wajib", () => {
  const jurongs = src("src/lib/jurongs.ts");
  const intervention = src("src/components/admin/InterventionManager.tsx");
  const stats = src("src/components/admin/StatsManager.tsx");
  const homeStats = src("src/components/home/Stats.tsx");
  const adminCapaian = src("src/app/admin/capaian/page.tsx");

  const names = [
    "Ulee Jurong Kemuning",
    "Ulee Jurong Seroja",
    "Ulee Jurong Sedap Malam",
    "Ulee Jurong Mawar",
    "Ulee Jurong Melatika",
  ];
  for (const name of names) assert.ok(jurongs.includes(`"${name}"`), `Jurong hilang ${name}`);
  assert.ok(!jurongs.includes("Desa Cot"));

  assert.match(intervention, /JURONG_OPTIONS/);
  assert.match(intervention, />Jurong<\/label>|Jurong<\/label>/);
  assert.ok(!intervention.includes("Desa / Gampong"));
  assert.ok(!intervention.includes("Desa {a.desa}"));
  assert.match(intervention, /Jurong \{a\.desa\}/);
  // Data lama tidak dihapus; kolom DB `desa` tetap kompatibel.
  assert.match(intervention, /value=\{desa\}/);
  assert.match(intervention, /setDesa\(e\.target\.value\)/);
  assert.match(intervention, /\(JURONG_OPTIONS as readonly string\[\]\)\.includes\(desa\)/);

  assert.match(stats, /Total Jurong/);
  assert.match(stats, /Jurong Aktif/);
  assert.ok(!stats.includes("Total Desa"));
  assert.ok(!stats.includes("Desa Aktif"));
  assert.match(stats, /Daftar Jurong/);
  assert.match(stats, /total_desa/);   // backend/schema tidak diubah
  assert.match(stats, /desa_aktif/);
  assert.match(stats, /handleUpdate/); // persistence tetap UPSERT/insert + update

  assert.match(homeStats, /Total Jurong/);
  assert.match(homeStats, /Jurong Aktif/);
  assert.match(adminCapaian, /Total Jurong/);
  assert.match(adminCapaian, /Jurong Aktif/);
});

test("Highlight Wilayah Kerja + peta fokus Gampong Merduati + teks Wilayah Kerja", () => {
  const admin = src("src/components/admin/WorkAreaHighlightsManager.tsx");
  const map = src("src/components/InterventionMap.tsx");
  const homeMap = src("src/components/home/MapSection.tsx");
  const adminMap = src("src/components/admin/AdminInterventionMapCanvas.tsx");
  const page = src("src/app/dampak/wilayah-kerja/DampakWilayahKerjaPageClient.tsx");
  const center = src("src/lib/mapCenter.ts");

  // Admin: tombol non-submit dalam form + daftar harus type="button"
  assert.ok(!/<button(?![^>]*type=)[^>]*onClick/.test(admin), "ada button tanpa type= di WorkAreaHighlightsManager");
  assert.match(admin, /type="button" onClick=\{\(\) => handleEdit\(item\)\}/);
  assert.match(admin, /type="button" onClick=\{\(\) => handleDelete\(item\.id\)\}/);
  assert.ok(admin.includes('onClick={() => moveUp(item.id, item.display_order)}'), 'moveUp button');
  assert.ok(admin.includes('onClick={() => moveDown(item.id, item.display_order)}'), 'moveDown button');
  assert.ok(admin.includes('onClick={() => handleToggleActive(item.id, item.is_active)}'), 'toggle button');
  assert.ok(admin.includes('type="submit"'), 'submit button type');
  assert.ok(admin.includes('disabled={loading}'), 'submit disabled');
  // Persistence checks error + refetch
  assert.match(admin, /if \(error\) throw error;/);
  assert.match(admin, /await fetchItems\(\);/);
  assert.match(admin, /\.delete\(\)\.eq\("id", id\)/);
  assert.match(admin, /\.update\(payload\)\.eq\("id", editingId\)/);

  // Gampong Merduati default focus
  assert.match(center, /GAMPONG_MERDUATI_CENTER/);
  assert.match(center, /5\.5582406/);
  assert.match(center, /95\.3135179/);
  assert.match(center, /GAMPONG_MERDUATI_ZOOM/);
  assert.match(map, /center=\{gampongMerduatiCenter\}/);
  assert.match(map, /zoom=\{GAMPONG_MERDUATI_ZOOM\}/);
  assert.match(map, /setView\(GAMPONG_MERDUATI_CENTER, GAMPONG_MERDUATI_ZOOM/);
  assert.ok(!map.includes("[4.6951, 96.7494]"));
  assert.match(homeMap, /center=\{center\}/); // center=GAMPONG_MERDUATI_CENTER
  assert.match(homeMap, /GAMPONG_MERDUATI_CENTER/);
  assert.match(adminMap, /GAMPONG_MERDUATI_CENTER/);
  assert.match(adminMap, /GAMPONG_MERDUATI_ZOOM/);

  // Halaman Wilayah Kerja teks
  assert.match(
    page,
    /BUMG Taman Siswa Merduati bekerja di 5 Jurong\. Sebaran wilayah intervensi BUMG Taman Siswa merduati dapat dilihat pada peta interaktif di bawah ini\./
  );
  assert.ok(!page.includes("BUMG Gampong Merduati bekerja di berbagai wilayah di Aceh. Sebaran wilayah intervensi pendampingan masyarakat"));
  // No hardcoded fallback cards
  assert.ok(!page.includes("Kami melayani berbagai desa dan komunitas di seluruh Provinsi Aceh"));
  assert.ok(!page.includes("[1, 2, 3].map"));
  // Kabupaten di kartu statistik Wilayah Kerja diganti Jurong; schema kabupaten tidak dihapus.
  assert.ok(!page.includes('new Set(areas.map((a) => a.kabupaten)).size'));
  assert.ok(page.includes('new Set(areas.map((a) => a.desa)).size'));
  assert.ok(!page.includes('"Kabupaten" : "Regencies"'));
});

test("Footer tagline BUMG = Digitalisasi Usaha, Transparansi, Kemandirian Ekonomi Gampong", () => {
  const footer = src("src/components/Footer.tsx");
  assert.match(footer, /Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong/);
  assert.ok(!footer.includes("Kolaborasi - Berkelanjutan - Inklusi - Resiliensi. Mendukung pemulihan pasca bencana dan pemberdayaan masyarakat di Aceh."));
});

test("Modern BUMG palette konsisten + navy nav + kontras key", () => {
  const globals = src("src/app/globals.css");
  const admin = src("src/app/admin/admin.css");
  const navbar = src("src/components/Navbar.tsx");
  const footer = src("src/components/Footer.tsx");

  for (const token of [
    "#0284C7", "#10B981", "#0A2540", "#F5F7FA", "#FFFFFF", "#E6F2FB", "#1E293B",
  ]) assert.ok(globals.includes(token), `palette token ${token}`);

  assert.match(admin, /--admin-navy:\s*#142D4E/i);
  assert.match(admin, /--admin-navy-soft:\s*#1565C0/i);
  assert.match(admin, /--admin-canvas:\s*#F8FAFC/i);
  assert.match(admin, /--admin-success:\s*#10B981/i);
  assert.match(admin, /--admin-accent:\s*#DBEAFE/i);
  assert.match(admin, /\.admin-nav-item\.is-active[\s\S]*var\(--admin-accent\)/);

  // Navbar putih (desain baru) dengan CTA biru; footer navy.
  assert.match(navbar, /<nav className="sticky top-0 z-50[\s\S]*?bg-white\/95/);
  assert.match(navbar, /bg-\[#0284C7\][^"]*text-white/);
  assert.match(footer, /bg-\[#0A2540\]/);

  // Scan komponen + stylesheet untuk palette lama
  for (const p of ["src/components/Navbar.tsx","src/components/Footer.tsx","src/app/admin/admin.css","src/app/globals.css"]) {
    const s = src(p);
    assert.ok(!s.includes("#1d4e89"), `old blue ${p}`);
    assert.ok(!s.includes("#1D4E89"), `old blue ${p}`);
    assert.ok(!s.includes("#153a66"), `old hover ${p}`);
    assert.ok(!s.includes("#c05c46"), `old accent ${p}`);
  }
});

function contrastRatio(a,b) {
  const lum=(hex)=>{hex=hex.replace("#","");const [r,g,bl]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*r+.7152*g+.0722*bl;};
  const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

test("WCAG kontras palette utama >= 4.5", () => {
  assert.ok(contrastRatio("#026FA8","#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#FFFFFF","#026FA8") >= 4.5);
  assert.ok(contrastRatio("#FFFFFF","#0D3B66") >= 4.5);
  assert.ok(contrastRatio("#0D3B66","#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#1E293B","#F5F7FA") >= 4.5);
  assert.ok(contrastRatio("#1E293B","#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#026FA8","#E6F2FB") >= 4.5);
  // #0284C7 hanya untuk elemen dekoratif / teks besar (ikon, badge, angka).
  assert.ok(contrastRatio("#0284C7","#FFFFFF") >= 3);
});

test("Agenda + Pengumuman publik + admin + kalender + ICS + RLS akses", () => {
  const page = src("src/app/pengumuman/PengumumanClient.tsx");
  const calendar = src("src/components/AgendaCalendar.tsx");
  const agenda = src("src/lib/agenda.ts");
  const admin = src("src/components/admin/BumgTahapOneManager.tsx");
  const rls = src("supabase/agenda_announcements.sql");

  // Publik terpisah + akses + pencarian + filter + masyarakat
  assert.match(page, /id="pengumuman"/);
  assert.match(page, /id="agenda"/);
  assert.match(page, /Cari pengumuman/);
  assert.match(page, /Cari agenda/);
  assert.match(page, /Akan datang \+ berlangsung/);
  assert.match(page, /agendaScope === "past"/);
  assert.match(page, /is_pinned/);
  assert.match(page, /is_active.*true/);   // query hanya agenda+pengumuman aktif
  assert.match(page, /sanitizeHtml\(item\.content\)/);
  assert.match(calendar, /sanitizeHtml\(item\.content\)/);

  // Kalender responsif + keyboard + kosong + format + download
  assert.match(calendar, /calendarGrid\(month\.getFullYear\(\), month\.getMonth\(\)\)/);
  assert.match(calendar, /role="grid"/);
  assert.match(calendar, /role="gridcell"/);
  assert.match(calendar, /aria-label=\{label\}/);
  assert.match(calendar, /Bulan sebelumnya/);
  assert.match(calendar, /Bulan berikutnya/);
  assert.match(calendar, /Hari ini/);
  assert.match(calendar, /Tidak ada agenda pada periode ini/);
  assert.match(calendar, /min-h-14[\s\S]*sm:min-h-20/);
  assert.match(page, /role="group" aria-label="Pilih format agenda"/);
  assert.match(page, /Daftar/);
  assert.match(page, /Kalender/);
  assert.match(page, /Download agenda \(\.ics\)/);
  assert.match(calendar, /Tambah ke kalender \(\.ics\)/);

  // ICS valid + escape + UTC + event fields
  assert.match(agenda, /BEGIN:VCALENDAR/);
  assert.match(agenda, /BEGIN:VEVENT/);
  assert.match(agenda, /DTSTAMP:/);
  assert.match(agenda, /DTSTART:/);
  assert.match(agenda, /DTEND:/);
  assert.match(agenda, /SUMMARY:/);
  assert.match(agenda, /DESCRIPTION:/);
  assert.match(agenda, /export function escapeIcs/);
  assert.ok(agenda.includes('toISOString().replace(/[-:]/g, "")'), "ICS UTC date");
  assert.match(agenda, /export function createIcsCalendar/);

  // Admin type + agenda fields + validation + list + buttons
  assert.match(admin, /"Pengumuman" \| "Agenda"/);
  assert.match(admin, /value="Agenda">Agenda<\/option>/);
  assert.match(admin, /Waktu mulai agenda/);
  assert.match(admin, /Waktu selesai/);
  assert.match(admin, /Isi lengkap/);
  assert.match(admin, /Ringkasan/);
  assert.match(admin, /is_pinned/);
  assert.match(admin, /is_active/);
  assert.match(admin, /announcementType === "Agenda" && !startsAtIso/);
  assert.match(admin, /Waktu selesai harus setelah waktu mulai/);
  assert.match(admin, /starts_at: startsAtIso/);
  assert.match(admin, /ends_at: endsAtIso/);
  assert.match(admin, /content: content\.trim\(\) \|\| null/);
  assert.match(admin, /excerpt: subtitle\.trim\(\) \|\| null/);
  assert.match(admin, /type="button" onClick=\{\(\)=>removeRow\(row\.id\)\}/);
  assert.ok(!admin.includes("type=\"Pengumuman\", is_active: true"));

  // RLS hanya Agenda type ikut terbit; policy create/drop only, no schema
  assert.match(rls, /lower\(type\) = 'agenda'/);
  assert.match(rls, /starts_at is null or starts_at <= now\(\)/);
  assert.match(rls, /ends_at is null or ends_at >= now\(\)/);
  assert.match(rls, /is_active = true/);
  assert.ok(!rls.includes("create table"));
  assert.ok(!rls.includes("drop table"));
});

test("Announcement template permanen + WhatsApp Business Cloud + queue + retry + consent + unsubscribe + admin dashboard", () => {
  const template = src("src/lib/announcementTemplate.ts");
  const admin = src("src/components/admin/BumgTahapOneManager.tsx");
  const sender = src("src/components/admin/AnnouncementWhatsApp.tsx");
  const stageThree = src("src/components/admin/BumgStageThreeManager.tsx");
  const announcement = src("src/app/pengumuman/PengumumanClient.tsx");
  const agenda = src("src/components/AgendaCalendar.tsx");
  const agendaLib = src("src/lib/agenda.ts");
  const sql = src("supabase/announcement_whatsapp.sql");
  const edge = src("supabase/functions/announcement-whatsapp-dispatch/index.ts");
  const unsubscribe = src("src/app/unsubscribe-whatsapp/page.tsx");

  // Template permanen + field + salam + penutup + jadwal + lokasi + penyelenggara
  for (const phrase of [
    "Assalamu’alaikum Wr. Wb.", "Salam sejahtera.", "Judul Pengumuman", "Salam Pembuka", "Isi Pengumuman",
    "Hari/Tanggal", "Waktu", "Lokasi", "Penyelenggara", "Informasi Tambahan", "Penutup", "Wassalamu’alaikum Wr. Wb.",
  ]) assert.ok(template.includes(phrase), `template field ${phrase}`);
  assert.match(template, /announcementSummary/);
  assert.match(template, /announcementLink/);
  assert.match(template, /announcementSchedule/);
  assert.match(template, /renderAnnouncementTemplate/);
  assert.match(template, /ANNOUNCEMENT_ORGANIZER = "BUMG Taman Siswa Merduati"/);
  assert.match(template, /Tautan pengumuman:/);
  assert.match(template, /Berhenti berlangganan:/);
  assert.match(template, /Demikian pengumuman ini disampaikan/);

  // Admin field + template auto + WA sender
  assert.match(admin, /section === "announcements"/);
  assert.match(admin, /Judul Pengumuman \/ Agenda/);
  assert.match(admin, /value="Agenda">Agenda/);
  assert.match(admin, /location, setLocation|setLocation\(/);
  assert.match(admin, /organizer, setOrganizer|setOrganizer\(/);
  assert.match(admin, /additionalInfo, setAdditionalInfo|setAdditionalInfo\(/);
  assert.match(admin, /location: location\.trim\(\) \|\| null/);
  assert.match(admin, /organizer: organizer\.trim\(\) \|\| null/);
  assert.match(admin, /additional_info: additionalInfo\.trim\(\) \|\| null/);
  assert.match(admin, /AnnouncementWhatsAppSender/);
  assert.match(admin, /AnnouncementWhatsAppDashboard/);
  assert.match(sender, /renderAnnouncementTemplate\(announcement/);
  assert.match(sender, /Kirim via WhatsApp/);
  assert.match(sender, /p_recipient_scope|recipient_scope/); // p_scope maps server

  // Kirim via WhatsApp + recipient scope + count + preview + confirmation
  assert.match(sender, /value="all">Seluruh warga/);
  assert.match(sender, /value="dusun">Berdasarkan dusun/);
  assert.match(sender, /p_scope: scope/);
  assert.match(sender, /p_dusun: scope === "dusun"/);
  assert.match(sender, /announcement_whatsapp_recipient_count/);
  assert.match(sender, /Jumlah penerima/);
  assert.match(sender, /Pratinjau pesan/);
  assert.match(sender, /Konfirmasi pengiriman massal/);
  assert.match(sender, /checked=\{confirmed\}/);
  assert.match(sender, /disabled=\{!confirmed/);
  assert.match(sender, /recipientCount === 0/);
  assert.match(sender, /queue_announcement_whatsapp/);
  assert.match(sender, /p_announcement_id: announcement\.id/);
  assert.match(sender, /p_message: renderedMessage/);
  assert.match(sender, /functions\.invoke\("announcement-whatsapp-dispatch"/);
  assert.match(sender, /body: \{ job_id: jobId \}/);

  // RPC + consent + DB real source + no duplicate + no NIK + additive no-drop
  assert.match(sql, /alter table public\.customers add column if not exists whatsapp_opt_in boolean not null default false/);
  assert.match(sql, /alter table public\.customers add column if not exists whatsapp_opt_out_at timestamptz/);
  assert.match(sql, /alter table public\.customers add column if not exists whatsapp_unsubscribe_token uuid not null default gen_random_uuid\(\)/);
  assert.match(sql, /alter table public\.announcements add column if not exists location text/);
  assert.match(sql, /alter table public\.announcements add column if not exists organizer text/);
  assert.match(sql, /alter table public\.announcements add column if not exists additional_info text/);
  assert.match(sql, /c\.status = 'Aktif'/);
  assert.match(sql, /c\.whatsapp_opt_in = true/);
  assert.match(sql, /c\.whatsapp_opt_out_at is null/);
  assert.match(sql, /public\.announcement_phone_e164\(c\.phone\)/);
  assert.ok(!sql.includes("nik")); // SQL baru tidak memakai NIK
  assert.match(sql, /distinct on \(phone_e164\)/);
  assert.match(sql, /coalesce\(p_scope, 'all'\) <> 'dusun'/);
  assert.match(sql, /lower\(trim\(coalesce\(c\.dusun, ''\)\)\) = lower\(trim\(coalesce\(p_dusun, ''\)\)\)/);
  assert.ok(sql.includes("if left(digits, 1) = '0' then"));
  assert.ok(sql.includes("normalized := '62' || substr(digits, 2);"));
  assert.ok(!sql.includes("drop table")); assert.ok(!sql.includes("drop column")); assert.ok(!sql.includes("drop data"));
  assert.match(sql, /create table if not exists public\.announcement_whatsapp_jobs/);
  assert.match(sql, /create table if not exists public\.announcement_whatsapp_deliveries/);
  assert.match(sql, /unique\(job_id, phone_e164\)/);
  assert.match(sql, /status in \('pending', 'processing', 'sent', 'failed', 'skipped', 'cancelled'\)/);
  assert.match(sql, /attempts integer not null default 0/);
  assert.match(sql, /max_attempts integer not null default 4/);
  assert.match(sql, /next_retry_at timestamptz/);
  assert.match(sql, /provider_message_id text/);
  assert.match(sql, /error_message text/);
  assert.match(sql, /sent_at timestamptz/); assert.match(sql, /failed_at timestamptz/);
  assert.match(sql, /create or replace function public\.queue_announcement_whatsapp/);
  assert.match(sql, /public\.timang_request_can\('bumg_announcements', 'create'\)/);
  assert.match(sql, /public\.timang_request_can\('bumg_announcements', 'view'\)/);
  assert.match(sql, /create or replace function public\.announcement_whatsapp_unsubscribe\(p_token uuid\)/);
  assert.match(sql, /whatsapp_opt_in = false/);
  assert.match(sql, /create or replace function public\.announcement_whatsapp_stats\(\)/);
  for (const key of ["total_announcements","total_recipients","sent_messages","failed_messages","waiting_messages"]) assert.ok(sql.includes(key), `stat ${key}`);
  assert.match(sql, /enable row level security/); assert.match(sql, /grant execute on function public\.queue_announcement_whatsapp\(bigint, text, text, text\) to authenticated/);

  // Consent admin uses existing customers + dusun, no duplicate
  assert.match(stageThree, /Warga menyetujui menerima pengumuman resmi \+ agenda via WhatsApp/);
  assert.match(stageThree, /checked=\{customerForm\.whatsapp_opt_in\}/);
  assert.match(stageThree, /whatsapp_opt_in: customerForm\.whatsapp_opt_in/);
  assert.match(stageThree, /value=\{customerForm\.dusun/);
  assert.match(stageThree, /value=\{customerForm\.phone/);

  // Cloud API official + env secrets + no hardcoded token + template + retry + consent recheck + concurrency + queue
  assert.match(edge, /https:\/\/graph\.facebook\.com/);
  assert.match(edge, /WHATSAPP_ACCESS_TOKEN/); assert.match(edge, /WHATSAPP_PHONE_NUMBER_ID/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/); assert.match(edge, /SUPABASE_ANON_KEY/);
  assert.ok(!/WHATSAPP_ACCESS_TOKEN\s*=\s*["'][A-Za-z0-9_-]{8}/.test(edge));
  assert.match(edge, /WHATSAPP_TEMPLATE_NAME/); assert.match(edge, /WHATSAPP_TEMPLATE_LANGUAGE/);
  assert.match(edge, /messaging_product: "whatsapp"/); assert.match(edge, /recipient_type: "individual"/); assert.match(edge, /to,/); assert.match(edge, /type: "text"/); assert.match(edge, /type: "template"/);
  assert.match(edge, /sendWithRetry/); assert.match(edge, /maxAttempts/); assert.match(edge, /backoff/); assert.match(edge, /retryable/); assert.match(edge, /429/); assert.match(edge, /response.status >= 500/);
  assert.match(edge, /recheckConsent/); assert.match(edge, /whatsapp_opt_in/); assert.match(edge, /whatsapp_opt_out_at/);
  assert.match(edge, /providerMessageId/); assert.match(edge, /error_code/); assert.match(edge, /error_message/); assert.match(edge, /attempts/); assert.match(edge, /sent_at/); assert.match(edge, /failed_at/);
  assert.match(edge, /runPool/); assert.match(edge, /siteUrl/); assert.match(edge, /unsubscribeUrl/); assert.match(edge, /\{\{UNSUBSCRIBE_URL\}\}/);
  assert.match(edge, /requireAdmin/); assert.match(edge, /admin_whoami/); assert.match(edge, /x-bumg-token/); assert.match(edge, /bumg_announcements/);

  // Riwayat + stats rendered
  for (const piece of ["Pengumuman","Penerima","Pesan Berhasil","Pesan Gagal","Menunggu","Riwayat pengiriman","Riwayat per pengumuman / job"]) assert.ok(sender.includes(piece), `dashboard ${piece}`);
  assert.match(sender, /sent_messages/); assert.match(sender, /failed_messages/); assert.match(sender, /waiting_messages/); assert.match(sender, /total_recipients/); assert.match(sender, /total_announcements/);
  assert.match(sender, /STATUS_LABEL/); assert.match(sender, /Menunggu/); assert.match(sender, /Terkirim/); assert.match(sender, /Gagal/); assert.match(sender, /Diproses/); assert.match(sender, /Dilewati/);

  // Publik terpisah + location + organizer + info + ICS + responsive
  assert.match(announcement, /location/); assert.match(announcement, /organizer/); assert.match(announcement, /additional_info/); assert.match(announcement, /sanitizeHtml\(item\.content\)/);
  assert.match(agenda, /location/); assert.match(agenda, /organizer/); assert.match(agenda, /additional_info/); assert.match(agenda, /sanitizeHtml\(item\.content\)/);
  assert.match(agendaLib, /LOCATION:\$\{escapeIcs\(item\.location\.trim\(\)\)\}/);
  // calendar responsive contract
  const agendaCalendar = src("src/components/AgendaCalendar.tsx");
  assert.match(agendaCalendar, /min-h-14[\s\S]*sm:min-h-20/);
  assert.ok(!announcement.includes("dangerouslySetInnerHTML={{ __html: item.content }}"));

  // Unsubscribe publik + DB token
  assert.match(unsubscribe, /useSearchParams/); assert.match(unsubscribe, /announcement_whatsapp_unsubscribe/); assert.match(unsubscribe, /p_token: token/);
  assert.match(unsubscribe, /Berhenti berlangganan/); assert.match(unsubscribe, /Suspense/); assert.match(unsubscribe, /role="status"/); assert.match(unsubscribe, /role="alert"/);
});

test("Wilayah Kerja legenda sederhana + batas Gampong Merduati terlihat", () => {
  const map = src("src/components/InterventionMap.tsx");
  const legend = src("src/components/Legend.tsx");
  const boundary = JSON.parse(readFileSync(join(ROOT, "public/geojson/gampong-merduati.geojson"), "utf8"));

  assert.match(map, /public\/geojson\/gampong-merduati\.geojson|"\/geojson\/gampong-merduati\.geojson"/);
  assert.match(map, /name="Batas Gampong Merduati"/);
  assert.match(map, /checked=\{true\}/);
  assert.match(map, /Gampong Merduati, Kuta Raja, Banda Aceh/);
  assert.match(map, /OpenStreetMap/);
  assert.match(map, /gampongMerduatiStyle/);
  assert.match(legend, /Batas Gampong Merduati/);
  assert.match(legend, /OpenStreetMap/); assert.match(legend, /ODbL/);
  assert.match(legend, /aria-label="Legenda peta"/);
  assert.match(legend, /programTypes/);
  assert.ok(!legend.includes("allProgramTypes"));
  assert.ok(!map.includes("const allProgramTypes"));
  assert.ok(!map.includes("const isProgramTypeVisible"));
  assert.match(map, /min\(240px, calc\(100% - 2rem\)\)/); // responsive legend panel

  assert.equal(boundary.type, "FeatureCollection");
  assert.ok(boundary.metadata?.source?.includes("OpenStreetMap"));
  assert.ok(boundary.metadata?.license?.includes("ODbL"));
  assert.equal(boundary.metadata?.osm_type, "relation");
  assert.equal(boundary.metadata?.osm_id, 9008051);
  assert.ok(Array.isArray(boundary.features) && boundary.features.length === 1);
  const feature = boundary.features[0];
  assert.equal(feature.type, "Feature");
  assert.equal(feature.properties.name, "Gampong Merduati");
  assert.equal(feature.properties.name_local, "Merduati");
  assert.equal(feature.properties.admin_level, "8");
  assert.equal(feature.properties.kabupaten, "Banda Aceh");
  assert.equal(feature.properties.kecamatan, "Kuta Raja");
  assert.equal(feature.geometry.type, "Polygon");
  assert.ok(feature.geometry.coordinates[0].length > 100, "real administrative polygon coordinates");
  assert.deepEqual(feature.geometry.coordinates[0][0], feature.geometry.coordinates[0].at(-1));
});
