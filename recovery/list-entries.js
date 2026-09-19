/**
 * Daftar SEMUA entri cache Supabase (tanpa dedup) + jumlah baris JSON-nya,
 * supaya bisa dipilih respons terlengkap per tabel.
 *
 * Jalankan: node recovery/list-entries.js [cacheDir]
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const CACHE_DIR =
  process.argv[2] ||
  "/home/imunandar/.config/Code/Partitions/vscode-browser/Cache/Cache_Data";
const URL_RE =
  /https:\/\/[a-z0-9]{20}\.supabase\.co\/(?:rest|storage)\/v1\/[A-Za-z0-9._~%()@!$&+,;=:\/-]*/g;

function decodeDeflate(buf) {
  const out = [];
  for (let i = 0; i < buf.length - 1; i++) {
    if (buf[i] === 0x1f && buf[i + 1] === 0x8b) {
      try {
        out.push(zlib.inflateRawSync(buf.subarray(i + 10)));
      } catch {
        /* lewati */
      }
    }
  }
  return out;
}

function pickJson(chunks) {
  for (const c of chunks) {
    const s = c.toString("utf8");
    const start = s.search(/[[{]/);
    if (start === -1) continue;
    try {
      return JSON.parse(s.slice(start));
    } catch {
      /* lanjut */
    }
  }
  return null;
}

const rows = [];
for (const f of fs.readdirSync(CACHE_DIR)) {
  const full = path.join(CACHE_DIR, f);
  if (!fs.statSync(full).isFile()) continue;
  const buf = fs.readFileSync(full);
  const urls = [...new Set(buf.toString("latin1").match(URL_RE) || [])];
  if (!urls.length) continue;
  const json = pickJson(decodeDeflate(buf));
  for (const u of urls) {
    const table = (u.match(/\/rest\/v1\/([a-z_]+)/i) || [])[1];
    rows.push({
      file: f,
      bytes: buf.length,
      table: table || "(storage)",
      rows: Array.isArray(json) ? json.length : json ? 1 : null,
      query: u.replace(/https:\/\/[a-z0-9]+\.supabase\.co/, "").slice(0, 110),
    });
  }
}

rows.sort((a, b) => a.table.localeCompare(b.table) || (b.rows ?? -1) - (a.rows ?? -1));
for (const r of rows) {
  console.log(
    `${String(r.table).padEnd(22)} rows=${String(r.rows ?? "-").padEnd(4)} ${String(
      r.bytes
    ).padStart(7)}B  ${r.file.padEnd(22)} ${r.query}`
  );
}
console.log(`\nTotal entri: ${rows.length}`);