/**
 * Inventaris: daftar semua endpoint Supabase & file media yang pernah
 * dimuat browser (Firefox places.sqlite + localStorage localhost:3000).
 *
 * Jalankan: node recovery/inventory.js
 */
const fs = require("fs");
const path = require("path");
const os = require("os");

let DatabaseSync;
try {
  ({ DatabaseSync } = require("node:sqlite"));
} catch (e) {
  console.error("node:sqlite tidak tersedia:", e.message);
  process.exit(1);
}

const FF = path.join(
  os.homedir(),
  "snap/firefox/common/.mozilla/firefox/g55777w0.default"
);
const TMP = "/tmp/inv";
fs.mkdirSync(TMP, { recursive: true });

function copy(src, name) {
  if (!fs.existsSync(src)) return null;
  const dst = path.join(TMP, name);
  fs.copyFileSync(src, dst);
  for (const ext of ["-wal", "-shm"]) {
    if (fs.existsSync(src + ext)) fs.copyFileSync(src + ext, dst + ext);
  }
  return dst;
}

const out = { rest: {}, storage: [], localStorage: [] };

const places = copy(path.join(FF, "places.sqlite"), "places.sqlite");
if (places) {
  const db = new DatabaseSync(places, { readOnly: true });
  const rows = db
    .prepare(
      "SELECT url FROM moz_places WHERE url LIKE '%supabase.co/rest/v1/%' OR url LIKE '%supabase.co/storage/v1/%'"
    )
    .all();
  for (const { url } of rows) {
    const rest = url.match(/\/rest\/v1\/([a-z_]+)/i);
    const stor = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/([^?"]+)/i);
    if (rest) out.rest[rest[1]] = (out.rest[rest[1]] || 0) + 1;
    else if (stor) out.storage.push(`${stor[1]}/${stor[2]}`);
  }
  db.close();
}

const ls = copy(
  path.join(FF, "storage/default/http+++localhost+3000/ls/data.sqlite"),
  "ls.sqlite"
);
if (ls) {
  const db = new DatabaseSync(ls, { readOnly: true });
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all();
  for (const { name } of tables) {
    try {
      const rows = db.prepare(`SELECT key, length(value) AS size FROM ${name}`).all();
      out.localStorage.push({ table: name, keys: rows.slice(0, 30) });
    } catch {
      /* tabel tanpa kolom key */
    }
  }
  db.close();
}

out.storage = [...new Set(out.storage)].sort();
console.log(JSON.stringify(out, null, 2));
console.log(
  `\nEndpoint REST unik: ${Object.keys(out.rest).length} | File media unik: ${out.storage.length}`
);