/**
 * Membuat bundel SQL siap-tempel untuk Supabase SQL Editor.
 *
 * Sumber kebenaran tetap berkas migrasi di `supabase/`. Bundel dihasilkan
 * otomatis agar urutan tidak salah dan tidak ada perbedaan isi.
 *
 *   npm run db:bundle
 *
 * Output:
 *   supabase/RUN-ALL-BUMG.sql        (wajib: rbac → tahap 1-5 → RLS hardening)
 *   supabase/RUN-ALL-BUMG-AUTH.sql   (tambahan opsional auth_bridge.sql)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const REQUIRED = [
  "rbac.sql",
  "rbac_hardening.sql",
  "tahap1_bumg_digital.sql",
  "tahap2_bumg_digital.sql",
  "tahap3_bumg_digital.sql",
  "tahap4_bumg_digital.sql",
  "tahap5_bumg_digital.sql",
  "rls_hardening_bumg.sql",
  "public_monitoring.sql",
];

const OPTIONAL_AUTH = ["auth_bridge.sql"];

function header(files, withAuth) {
  const list = files
    .map((file, i) => `--   ${String(i + 1).padStart(2, " ")}. supabase/${file}`)
    .join("\n");

  return `-- ============================================================================
--  BUMG MERDUATI DIGITAL — BUNDEL SQL SUPABASE (SIAP JALAN)
--  Dihasilkan otomatis oleh scripts/buildSqlBundle.mjs — JANGAN edit manual.
--  Ubah berkas sumber di supabase/, lalu jalankan: npm run db:bundle
-- ============================================================================
--
--  CARA PAKAI
--    1. Supabase Dashboard -> SQL Editor -> New query.
--    2. Salin SELURUH isi berkas ini, tempel, lalu Run.
--    3. Tunggu sampai selesai tanpa teks merah.
--    4. Lanjutkan dengan: npm run check:supabase
--
--  ISI (urutan eksekusi)
${list}
--
--  CATATAN PENTING
--   * Bundel ini idempoten dan aman dijalankan ulang secara UTUH. Jangan
--     menjalankan sebagian berkas saja, karena rbac.sql membuka policy lama
--     yang harus ditutup kembali oleh rls_hardening_bumg.sql di akhir.
--   * Akun default: admin@bumgmerduati.local / admin123
--     GANTI PASSWORD setelah login pertama (RBAC -> Pengguna -> Password).
--   * Setelah SQL ini, build/deploy ulang aplikasi agar header x-bumg-token
--     terkirim, lalu logout dan login ulang.
${withAuth ? `--   * Bagian auth_bridge.sql membuat jembatan Supabase Auth. Login lama tetap\n--     dipakai sampai NEXT_PUBLIC_BUMG_AUTH_MODE=supabase di-set dan di-build.\n` : ""}-- ============================================================================

`;
}

function formatSection(index, total, file, body) {
  const bar = "-- " + "#".repeat(74);
  return `${bar}
-- ## [${index}/${total}] supabase/${file}
${bar}

${body.trimEnd()}

`;
}

function build(files, outputName, withAuth) {
  const total = files.length;
  let out = header(files, withAuth);

  files.forEach((file, i) => {
    const body = readFileSync(join(ROOT, "supabase", file), "utf8");
    out += formatSection(i + 1, total, file, body);
  });

  out += `-- ============================================================================
--  VERIFIKASI (buka komentar satu per satu bila perlu)
-- ============================================================================
--
-- -- 1. Semua tabel BUMG Tahap 1-5 ada
-- select table_name from information_schema.tables
-- where table_schema = 'public' and table_name in (
--   'bumg_profile','bumg_management','announcements','documents','audit_logs',
--   'business_units','financial_categories','financial_transactions','assets','asset_maintenance',
--   'customers','service_requests','complaints','umkm',
--   'waste_customers','waste_officers','waste_schedules','waste_transactions','waste_bank','waste_bank_records',
--   'donors','donation_payments','donation_allocations',
--   'performance_indicators','performance_realizations','performance_evaluations'
-- ) order by table_name;
--
-- -- 2. Role: 4 role lama + 7 role BUMG (total 11)
-- select id, name, is_system from public.rbac_roles order by id;
--
-- -- 3. RLS aktif pada tabel sensitif
-- select c.relname, c.relrowsecurity from pg_class c
-- join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r'
--   and c.relname in ('customers','donors','financial_transactions','umkm','rbac_permissions')
-- order by c.relname;
--
-- -- 4. Simulasi anon: data pribadi harus 0, konten publik tetap terbaca
-- set role anon;
-- select count(*) from public.posts;
-- select count(*) from public.public_unit_finance;
-- select count(*) from public.customers;
-- select count(*) from public.donors;
-- select count(*) from public.financial_transactions;
-- reset role;
--
-- ============================================================================
--  SELESAI. Lanjutkan: npm run check:supabase
-- ============================================================================
`;

  // Jaga-jaga: jangan sampai ada baris non-SQL (mis. pemisah `####`) lolos.
  const badLine = out.split("\n").findIndex((line) => line.startsWith("#"));
  if (badLine !== -1) {
    throw new Error(`${outputName}: baris ${badLine + 1} bukan komentar SQL: ${out.split("\n")[badLine]}`);
  }

  writeFileSync(join(ROOT, "supabase", outputName), out, "utf8");
  return { outputName, lines: out.split("\n").length - 1 };
}

for (const item of [
  build(REQUIRED, "RUN-ALL-BUMG.sql", false),
  build([...REQUIRED, ...OPTIONAL_AUTH], "RUN-ALL-BUMG-AUTH.sql", true),
]) {
  console.log(`✅ supabase/${item.outputName} (${item.lines} baris)`);
}
