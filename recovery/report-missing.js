/**
 * Analisis kelengkapan: bandingkan file media yang direferensikan data
 * dengan file yang berhasil dipulihkan dari cache.
 *
 * Jalankan: node recovery/report-missing.js
 */
const fs = require("fs");
const path = require("path");

const DUMP_DIR = path.join(__dirname, "dump-vscode");
const MEDIA_DIR = path.join(__dirname, "media-vscode");
const PROJECT = "yagfjztcgeqoamfypeag";

// 1. Kumpulkan semua path media yang direferensikan di dalam data.
const referenced = new Map(); // path -> [tabel]
for (const f of fs.readdirSync(DUMP_DIR)) {
  if (!f.endsWith(".json") || f === "_meta.json") continue;
  const table = f.replace(/\.json$/, "");
  const txt = fs.readFileSync(path.join(DUMP_DIR, f), "utf8");
  const re = new RegExp(
    `/${PROJECT}\\.supabase\\.co/storage/v1/object/(public|sign)/([^/"'\\s]+?)/([^"'\\s\\\\]+)`,
    "g"
  );
  let m;
  while ((m = re.exec(txt))) {
    const full = `${m[2]}/${m[3]}`;
    if (!referenced.has(full)) referenced.set(full, new Set());
    referenced.get(full).add(table);
  }
}

// 2. File yang sudah pulih.
const recovered = new Set(fs.readdirSync(MEDIA_DIR));

const rows = [...referenced.entries()].map(([full, tables]) => {
  const name = full.split("/").pop();
  const bucket = full.split("/")[0];
  const have = recovered.has(name) || recovered.has(decodeURIComponent(name));
  return { bucket, file: name, tables: [...tables].join(","), status: have ? "ADA" : "HILANG" };
});

rows.sort((a, b) => a.status.localeCompare(b.status) || a.file.localeCompare(b.file));
console.table(rows);

const missing = rows.filter((r) => r.status === "HILANG");
const unused = [...recovered].filter((f) => !rows.some((r) => r.file === f));

console.log(`\nDireferensikan : ${rows.length}`);
console.log(`Pulih          : ${rows.length - missing.length}`);
console.log(`Hilang         : ${missing.length}`);
if (unused.length) console.log(`File cache tak terpakai: ${unused.join(", ")}`);
if (missing.length) {
  console.log("\nDaftar file yang belum pulih (perlu di-upload ulang manual):");
  missing.forEach((m) => console.log(`  - ${m.bucket}/${m.file}  (dipakai: ${m.tables})`));
}