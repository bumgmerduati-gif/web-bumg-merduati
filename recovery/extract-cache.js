/**
 * PEMULIHAN DATA LSM TIMANG dari cache browser (Chromium Simple Cache).
 *
 * Konteks: project Supabase lama (yagfjztcgeqoamfypeag) sudah tidak ada di DNS,
 * sehingga seluruh konten dinamis website hilang. Respons REST yang pernah
 * dimuat browser masih tersimpan di cache dan bisa direkonstruksi di sini.
 *
 * Format Simple Cache Chromium: [kunci URL]\0 [headers]\0 [payload].
 *   - payload REST  : raw DEFLATE (tanpa header gzip) -> inflateRaw
 *   - payload gambar: byte mentah (JPEG/PNG)
 *
 * Pemakaian:
 *   node recovery/extract-cache.js [cacheDir] [label]
 *
 * Default: cache VS Code Simple Browser, label "vscode".
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const CACHE_DIR =
  process.argv[2] ||
  "/home/imunandar/.config/Code/Partitions/vscode-browser/Cache/Cache_Data";
const LABEL = process.argv[3] || "vscode";
const OUT_DIR = path.join(__dirname, `dump-${LABEL}`);
const MEDIA_DIR = path.join(__dirname, `media-${LABEL}`);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(MEDIA_DIR, { recursive: true });

// Hanya karakter URL-safe supaya tidak "menelan" byte biner payload gambar
// yang menyusul langsung setelah nama file di dalam berkas cache.
const URL_RE =
  /https:\/\/[a-z0-9]{20}\.supabase\.co\/(?:rest|storage)\/v1\/[A-Za-z0-9._~%()@!$&+,;=:?*/'\/-]*/g;

function decodeDeflate(buf) {
  const out = [];
  for (let i = 0; i < buf.length - 1; i++) {
    if (buf[i] === 0x1f && buf[i + 1] === 0x8b) {
      try {
        out.push(zlib.inflateRawSync(buf.subarray(i + 10)));
      } catch {
        /* lewati stream rusak */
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
      /* coba chunk berikutnya */
    }
  }
  return null;
}
const IMAGE_SIGNATURES = [
  { ext: "jpg", sig: Buffer.from([0xff, 0xd8, 0xff]) },
  { ext: "png", sig: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  { ext: "gif", sig: Buffer.from([0x47, 0x49, 0x46, 0x38]) },
  { ext: "webp", sig: Buffer.from("RIFF") },
  { ext: "svg", sig: Buffer.from("<svg") },
  { ext: "pdf", sig: Buffer.from("%PDF") },
];

function findAll(buf, needle) {
  const out = [];
  let i = buf.indexOf(needle);
  while (i !== -1) {
    out.push(i);
    i = buf.indexOf(needle, i + 1);
  }
  return out;
}

function findEnd(buf, start) {
  for (const marker of [
    Buffer.from("\xff\xff\xff\x00\x00\x00\x00"),
    Buffer.from("1/0/https://"),
  ]) {
    const i = buf.indexOf(marker, start);
    if (i !== -1) return i;
  }
  return buf.length;
}

/** Simpan byte gambar yang ter-cache, nama file dipertahankan seperti aslinya. */
function extractMedia(buf, url) {
  const name = decodeURIComponent(url.split("/").pop().split("?")[0]);
  for (const at of findAll(buf, Buffer.from(name))) {
    const start = at + Buffer.byteLength(name);
    for (const { ext, sig } of IMAGE_SIGNATURES) {
      const p = buf.indexOf(sig, Math.max(0, start - 8));
      if (p !== -1 && p < start + 64) {
        const end = findEnd(buf, p);
        fs.writeFileSync(path.join(MEDIA_DIR, name), buf.subarray(p, end));
        return { bytes: end - p, name, ext, saved: true };
      }
    }
  }
  return { name, saved: false };
}

// ---- Kumpulkan semua respons REST per tabel --------------------------------
const collected = {}; // table -> [{ json, url, file }]
const media = {};

for (const f of fs.readdirSync(CACHE_DIR)) {
  const full = path.join(CACHE_DIR, f);
  let stat;
  try {
    stat = fs.statSync(full);
  } catch {
    continue;
  }
  if (!stat.isFile()) continue;

  const buf = fs.readFileSync(full);
  const urls = [...new Set(buf.toString("latin1").match(URL_RE) || [])];
  if (!urls.length) continue;

  const json = pickJson(decodeDeflate(buf));

  for (const rawUrl of urls) {
    const url = rawUrl.replace(/%2C/g, ",");
    if (url.includes("/storage/v1/")) {
      const info = extractMedia(buf, rawUrl);
      if (info.saved) {
        media[url.slice(url.indexOf("/storage/v1/"))] = { file: info.name, bytes: info.bytes };
      }
    } else if (json) {
      const table = (url.match(/\/rest\/v1\/([a-z_]+)/i) || [])[1] || "unknown";
      (collected[table] ||= []).push({ json, url, file: f });
    }
  }
}
// ---- Tulis hasil: respons terlengkap per tabel, post_tags digabung --------
const report = { rest: {}, media: {}, skipped: [] };

for (const [table, entries] of Object.entries(collected)) {
  if (table === "post_tags") {
    const merged = [];
    const tagsById = new Map();
    for (const { json, url } of entries) {
      const postId = Number((url.match(/post_id=eq\.(\d+)/) || [])[1]);
      for (const row of Array.isArray(json) ? json : []) {
        if (row?.tags) {
          tagsById.set(row.tags.id, row.tags);
          merged.push({ post_id: postId, tag_id: row.tag_id ?? row.tags.id });
        } else if (row?.tag_id) {
          merged.push({ post_id: postId, tag_id: row.tag_id });
        }
      }
    }
    if (merged.length) {
      fs.writeFileSync(path.join(OUT_DIR, "post_tags.json"), JSON.stringify(merged, null, 2));
      report.rest.post_tags = { rows: merged.length, file: "post_tags.json", merged: true };
    }
    if (tagsById.size) {
      const tags = [...tagsById.values()];
      fs.writeFileSync(path.join(OUT_DIR, "tags.json"), JSON.stringify(tags, null, 2));
      report.rest.tags = { rows: tags.length, file: "tags.json", source: "relasi post_tags" };
    }
    continue;
  }

  const best = entries
    .map((e) => ({ ...e, rows: Array.isArray(e.json) ? e.json.length : e.json ? 1 : 0 }))
    .sort((a, b) => b.rows - a.rows)[0];

  if (!best.rows) {
    report.skipped.push({ table, note: "respons kosong / tidak terbaca" });
    continue;
  }
  fs.writeFileSync(path.join(OUT_DIR, `${table}.json`), JSON.stringify(best.json, null, 2));
  report.rest[table] = { rows: best.rows, file: `${table}.json`, query: best.url.slice(-70) };
}

fs.writeFileSync(
  path.join(OUT_DIR, "_meta.json"),
  JSON.stringify(
    { source: CACHE_DIR, label: LABEL, tables: report.rest, media, skipped: report.skipped },
    null,
    2
  )
);

console.log(JSON.stringify(report, null, 2));
console.log(
  `\nTabel: ${Object.keys(report.rest).length} | Media: ${Object.keys(media).length} | Dilewati: ${report.skipped.length}`
);