/**
 * Membuat `recovery/seed.sql` dari hasil pemulihan cache:
 *   1. Skema tabel disimpulkan dari data JSON (repo ini tidak menyimpan
 *      SQL CREATE TABLE untuk tabel inti).
 *   2. INSERT dengan id eksplisit + `on conflict do nothing` (aman diulang).
 *   3. Reset sequence id agar insert dari /admin tidak bentrok.
 *   4. RLS permisif untuk anon (aplikasi memakai anon key tanpa login).
 *   5. Bucket storage `media`/`reports` publik + policy-nya.
 *
 * Pemakaian:
 *   node recovery/build-seed.js https://PROJECT-BARU.supabase.co
 *
 * Tanpa argumen, host lama diganti placeholder {{SUPABASE_URL}}.
 */
const fs = require("fs");
const path = require("path");

const NEW_HOST = (process.argv[2] || "{{SUPABASE_URL}}").replace(/\/+$/, "");
const OLD_HOST = "https://yagfjztcgeqoamfypeag.supabase.co";
const DUMP_DIR = path.join(__dirname, "dump-vscode");
const META = JSON.parse(fs.readFileSync(path.join(DUMP_DIR, "_meta.json"), "utf8"));

// Urutan insert: tabel yang direferensikan lebih dulu.
const ORDER = ["programs", "tags", "posts", "post_tags"];
const tables = fs
  .readdirSync(DUMP_DIR)
  .filter((f) => f.endsWith(".json") && f !== "_meta.json")
  .map((f) => f.replace(/\.json$/, ""))
  .sort((a, b) => {
    const ia = ORDER.indexOf(a);
    const ib = ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });

const PREFERRED = {
  posts: ["id", "title", "content", "image_url", "credit", "program_id", "program_name", "category_id", "tags", "created_at"],
};

function isIsoDate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(s);
}

function inferType(samples) {
  const vals = samples.filter((v) => v !== null && v !== undefined);
  if (!vals.length) return "text";
  if (vals.every((v) => Array.isArray(v))) return "text[]";
  if (vals.every((v) => typeof v === "boolean")) return "boolean";
  if (vals.every((v) => typeof v === "number")) {
    return vals.every((v) => Number.isInteger(v)) ? "bigint" : "numeric";
  }
  if (vals.every((v) => typeof v === "object")) return "jsonb";
  if (vals.every((v) => isIsoDate(v))) return "timestamptz";
  return "text";
}

function quote(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}

function literal(v) {
  if (v === null || v === undefined) return "null";
  if (Array.isArray(v)) return `ARRAY[${v.map((x) => literal(x)).join(", ")}]::text[]`;
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  if (typeof v === "object") return `${quote(JSON.stringify(v))}::jsonb`;
  return quote(String(v).split(OLD_HOST).join(NEW_HOST));
}

function columnsOf(rows, table) {
  const set = new Set();
  rows.forEach((r) => Object.keys(r).forEach((k) => set.add(k)));
  const pref = PREFERRED[table] || [];
  return [...set].sort((a, b) => {
    const ia = pref.indexOf(a);
    const ib = pref.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
}

const ddl = [];
const inserts = [];
const sequences = [];
const summary = [];

for (const table of tables) {
  const raw = JSON.parse(fs.readFileSync(path.join(DUMP_DIR, `${table}.json`), "utf8"));
  const rows = Array.isArray(raw) ? raw : [raw];
  if (!rows.length) continue;

  const cols = columnsOf(rows, table);
  const colDefs = cols.map((c) => {
    const type = c === "id" ? "bigint" : inferType(rows.map((r) => r[c]));
    return `  ${c} ${type}${c === "id" ? " primary key" : ""}`;
  });

  const hasId = cols.includes("id");
  const note = hasId ? "" : `-- CATATAN: ${table} tidak punya kolom id pada data cache.\n`;
  ddl.push(
    `${note}create table if not exists public.${table} (\n${colDefs.join(",\n")}\n);\n` +
      `alter table public.${table} enable row level security;\n` +
      `drop policy if exists "anon_all_${table}" on public.${table};\n` +
      `create policy "anon_all_${table}" on public.${table} for all to anon using (true) with check (true);`
  );

  const values = rows
    .map((r) => `  (${cols.map((c) => literal(r[c])).join(", ")})`)
    .join(",\n");
  inserts.push(
    `insert into public.${table} (${cols.join(", ")}) values\n${values}\n` + `on conflict do nothing;`
  );

  if (hasId) {
    sequences.push(`do $$ begin
  perform setval(pg_get_serial_sequence('public.${table}', 'id'),
                 coalesce((select max(id) from public.${table}), 1));
exception when others then null; end $$;`);
  }

  summary.push({ table, rows: rows.length, columns: cols.length });
}

const header = `-- ============================================================================
--  SEED DATA LSM TIMANG  (hasil pemulihan dari cache browser)
--  Dibuat   : ${new Date().toISOString()}
--  Sumber   : ${META.source}
--  Host baru: ${NEW_HOST}
--
--  Cara pakai:
--    1. Buat project Supabase baru.
--    2. Isi .env.local (NEXT_PUBLIC_SUPABASE_URL + publishable/anon key).
--    3. Jalankan file ini di Supabase Dashboard -> SQL Editor -> Run.
--    4. Upload semua file di recovery/media-vscode/ ke bucket "media"
--       (nama file HARUS sama persis agar URL gambar tetap cocok).
--  Idempoten: aman dijalankan berulang (create if not exists + on conflict).
-- ============================================================================

`;

const storage = `
-- ---------- Storage: bucket publik + policy anon ----------
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public) values ('reports', 'reports', true)
on conflict (id) do update set public = true;

drop policy if exists "anon_storage_read" on storage.objects;
create policy "anon_storage_read" on storage.objects
  for select to anon using (bucket_id in ('media', 'reports'));

drop policy if exists "anon_storage_insert" on storage.objects;
create policy "anon_storage_insert" on storage.objects
  for insert to anon with check (bucket_id in ('media', 'reports'));

drop policy if exists "anon_storage_update" on storage.objects;
create policy "anon_storage_update" on storage.objects
  for update to anon using (bucket_id in ('media', 'reports'));

drop policy if exists "anon_storage_delete" on storage.objects;
create policy "anon_storage_delete" on storage.objects
  for delete to anon using (bucket_id in ('media', 'reports'));
`;

const sql = [
  header,
  "begin;\n",
  "-- ---------- 1. Skema tabel + RLS ----------\n",
  ddl.join("\n\n"),
  "\n-- ---------- 2. Storage ----------\n",
  storage,
  "\n-- ---------- 3. Data ----------\n",
  inserts.join("\n\n"),
  "\n-- ---------- 4. Sinkronisasi sequence id ----------\n",
  sequences.join("\n"),
  "\ncommit;\n",
].join("\n");

const outFile = path.join(__dirname, "seed.sql");
fs.writeFileSync(outFile, sql);

console.table(summary);
console.log(`\nDitulis     : ${path.relative(process.cwd(), outFile)} (${sql.length} byte)`);
console.log(`Host baru   : ${NEW_HOST}`);
console.log(`Media       : ${Object.keys(META.media).length} file (di recovery/media-vscode/)`);
console.log(`Dilewati    : ${JSON.stringify(META.skipped)}`);