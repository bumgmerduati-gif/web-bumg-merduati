/**
 * Cek koneksi ke Supabase cloud (berguna untuk memastikan anon key masih valid
 * setelah rotasi key / project sempat mati).
 *
 * Pemakaian:
 *   npm run check:supabase                      # baca .env.local lalu .env.production
 *   node scripts/checkSupabase.mjs <url> <anon-key>
 *
 * Yang diperiksa:
 *   1. REST + anon key benar-benar diterima (bukan "Invalid API key").
 *   2. Tabel yang dipakai aplikasi ada, lengkap dengan jumlah barisnya.
 *   3. RPC RBAC hasil `supabase/rbac_hardening.sql` sudah terpasang.
 *   4. Bucket `media` publik + contoh gambar dari `posts.image_url`.
 *
 * Keluar dengan kode 1 bila koneksi/kredensial bermasalah, supaya bisa dipakai
 * di CI/langkah verifikasi deploy.
 */
import { config } from "dotenv";
import { join } from "node:path";

// .env.local dulu (menang), lalu .env.production — sama seperti presedensi Next.
config({ path: join(process.cwd(), ".env.local") });
config({ path: join(process.cwd(), ".env.production") });

const url = (process.argv[2] || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const key = (process.argv[3] || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

/** Tabel yang dibaca/ditulis aplikasi (lihat src/lib/*, src/app/**). */
const TABLES = [
  "posts", "tags", "post_tags", "programs", "team_members", "partners",
  "hero_slides", "about_content", "approach_items", "company_info", "site_settings",
  "stats", "gallery", "gallery_categories", "stories", "reports",
  "contact_messages", "donation_info", "intervention_areas", "initiatives",
  "capaian_stats", "categories", "map_layers", "bumg_profile", "bumg_management", "announcements", "documents", "audit_logs", "business_units", "financial_categories", "financial_transactions", "assets", "asset_maintenance", "rbac_users", "rbac_roles",
  "rbac_permissions",
  // Tahap 3 — pelayanan & UMKM
  "customers", "service_requests", "complaints", "umkm",
  // Tahap 4 — smart waste
  "waste_customers", "waste_officers", "waste_schedules", "waste_transactions",
  "waste_bank", "waste_bank_records",
  // Tahap 5 — donasi & M&E
  "donors", "donation_payments", "donation_allocations",
  "performance_indicators", "performance_realizations", "performance_evaluations",
  "public_donation_summary", "public_unit_finance",
  // Public Monitoring kolom terbatas
  "public_performance_indicators", "public_performance_realizations", "public_performance_evaluations",
];

/** RPC yang dipanggil aplikasi (src/lib/auth.ts, RbacManager.tsx). */
const RPCS = [
  "verify_admin_login", "admin_whoami", "admin_logout",
  "admin_set_password", "admin_delete_user", "admin_set_user_role", "admin_upsert_user",
];

const headers = { apikey: key, Authorization: `Bearer ${key}` };
let failures = 0;

function ok(msg) { console.log(`✅ ${msg}`); }
function bad(msg) { failures++; console.log(`❌ ${msg}`); }
function warn(msg) { console.log(`⚠️  ${msg}`); }
function info(msg) { console.log(`   ${msg}`); }

async function tableInfo(table) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
    headers: { ...headers, Prefer: "count=exact", Range: "0-0" },
  });
  const range = res.headers.get("content-range") ?? "";
  const rows = range.includes("/") ? range.split("/")[1] : "?";
  if (res.ok || res.status === 206) return { ok: true, rows };
  const body = await res.text();
  if (/Invalid API key|JWT/i.test(body)) return { ok: false, reason: "anon key ditolak" };
  if (res.status === 404 || /does not exist/i.test(body)) return { ok: false, reason: "tabel belum ada" };
  if (res.status === 401 || res.status === 403) return { ok: true, rows: "dibatasi RLS" };
  return { ok: false, reason: `HTTP ${res.status}` };
}

const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * Argumen dummy sesuai signature di `supabase/rbac_hardening.sql`. Dipakai
 * untuk mengecek keberadaan fungsi tanpa menebak-nebak nama parameter.
 */
const RPC_ARGS = {
  verify_admin_login: { p_email: "__cek__", p_password: "__cek__" },
  admin_logout: { p_token: ZERO_UUID },
  admin_whoami: { p_token: ZERO_UUID },
  admin_set_password: { p_token: ZERO_UUID, p_user_id: 0, p_new_password: "__cek__" },
  admin_upsert_user: {
    p_token: ZERO_UUID,
    p_user_id: 0,
    p_name: "__cek__",
    p_email: "__cek__",
    p_role_id: 0,
    p_is_active: true,
    p_password: "__cek__",
  },
  admin_set_user_role: { p_token: ZERO_UUID, p_user_id: 0, p_role_id: 0 },
  admin_delete_user: { p_token: ZERO_UUID, p_user_id: 0 },
};

async function callRpc(name, body) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text().catch(() => "");
  return { res, text };
}

/**
 * Ada/tidaknya fungsi RPC. PostgREST menjawab 404 (PGRST202) baik saat fungsi
 * tidak ada maupun saat nama argumen tidak cocok; percobaan kedua memakai
 * daftar argumen dari SQL migration, dan terakhir memakai field `hint`
 * PostgREST (bukan `message`, karena message hanya mengulang argumen kita).
 */
async function rpcExists(name) {
  const first = await callRpc(name, RPC_ARGS[name] ?? { p_token: ZERO_UUID });
  if (first.res.status !== 404) return true;
  let hintParams = [];
  try {
    const parsed = JSON.parse(first.text);
    const m = String(parsed?.hint ?? "").match(new RegExp(`public\\.${name}\\(([^)]*)\\)`));
    if (m) hintParams = m[1].split(",").map((s) => s.trim()).filter(Boolean);
  } catch { /* body bukan JSON → anggap tidak ada petunjuk */ }
  if (!hintParams.length) return false;
  const body = {};
  for (const param of hintParams) {
    body[param] = /is_active/.test(param) ? true : /token/.test(param) ? ZERO_UUID : /(^|_)id$|role|order/.test(param) ? 0 : "__cek__";
  }
  const second = await callRpc(name, body);
  return second.res.status !== 404;
}

async function main() {
  console.log(`\n🔌 Cek koneksi Supabase → ${url || "(URL kosong)"}\n`);
  if (!url || !key) {
    bad("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi (cek .env.local).");
    process.exit(1);
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(url)) {
    warn(`Bentuk URL tidak lazim (harusnya https://<ref>.supabase.co): ${url}`);
  }
  const jwt = key.split(".");
  if (jwt.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(jwt[1], "base64url").toString("utf8"));
      info(`key role=${payload.role} ref=${payload.ref} exp=${new Date(payload.exp * 1000).toISOString()}`);
      if (payload.ref && !url.includes(payload.ref)) {
        bad("ref di anon key ≠ ref di URL — key ini milik project lain.");
      }
    } catch {
      warn("anon key tidak bisa dibaca (bukan format anon key Supabase?).");
    }
  } else {
    warn("anon key tidak berbentuk JWT (eyJ...); format baru sb_publishable_... juga didukung.");
  }

  // Probe pada tabel inti BUMG. Bila project benar-benar baru dan tabel
  // konten lama (posts) belum ada, jangan jadikan itu kegagalan keras:
  // peringatan per-tabel di bawah sudah menyebutnya.
  let probeTable = "bumg_profile";
  let probe = await tableInfo(probeTable);
  if (!probe.ok) {
    probeTable = "posts";
    probe = await tableInfo(probeTable);
  }
  if (!probe.ok) {
    bad(`REST tidak bisa dipakai: ${probe.reason}.`);
    process.exit(1);
  }
  ok(`REST + anon key diterima (${probeTable}: ${probe.rows} baris).`);

  const counts = new Map([[probeTable, probe.rows]]);
  for (const table of TABLES.filter((t) => t !== probeTable)) {
    const r = await tableInfo(table);
    if (r.ok) counts.set(table, r.rows);
    else if (r.reason === "anon key ditolak") bad(`${table}: anon key ditolak.`);
    else warn(`${table}: ${r.reason}.`);
  }
  info([...counts.entries()].map(([t, n]) => `${t}=${n}`).join("  "));

  const missingRpc = [];
  for (const name of RPCS) if (!(await rpcExists(name))) missingRpc.push(name);
  if (missingRpc.length) {
    warn(
      `RPC belum ada: ${missingRpc.join(", ")} — jalankan supabase/rbac_hardening.sql ` +
        "(tanpa itu login memakai jalur lokal)."
    );
  } else {
    ok("RPC RBAC terpasang (login & kelola pengguna divalidasi di server).");
  }

  const post = await fetch(`${url}/rest/v1/posts?select=image_url&not.image_url.is.null&limit=1`, { headers })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  const imageUrl = Array.isArray(post) ? post[0]?.image_url : undefined;
  if (!imageUrl) {
    // Tidak ada gambar di `posts` → uji bucket diri sendiri dengan probe
    // upload + read + delete agar bucket tidak dibiarkan tak teruji.
    const probeName = `__check_media_${Date.now()}.txt`;
    const probeUpload = await fetch(`${url}/storage/v1/object/media/${probeName}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "text/plain", "x-upsert": "true" },
      body: "ok",
    }).catch(() => null);
    if (!probeUpload?.ok) {
      const detail = probeUpload ? `HTTP ${probeUpload.status}` : "jaringan";
      bad(`Bucket media tidak menerima upload (${detail}).`);
    } else {
      const read = await fetch(`${url}/storage/v1/object/public/media/${probeName}`).catch(() => null);
      const readOk = read?.ok;
      if (!readOk) {
        bad(`Bucket media tidak bisa dibaca publik (HTTP ${read?.status ?? "jaringan"}).`);
      } else {
        ok("Bucket media publik OK (probe upload + read).");
      }
      await fetch(`${url}/storage/v1/object/media/${probeName}`, { method: "DELETE", headers })
        .catch(() => null);
    }
  } else {
    const media = await fetch(imageUrl);
    const type = media.headers.get("content-type") ?? "";
    if (media.ok && type.startsWith("image/")) {
      ok(`Bucket media publik OK (${imageUrl.split("/").pop()} → ${type}).`);
    } else {
      bad(`Gambar media tidak bisa dibaca: HTTP ${media.status} ${type} (${imageUrl}).`);
    }
  }

  console.log(
    failures === 0 ? "\n🎉 Koneksi Supabase cloud sehat.\n" : `\n⛔ ${failures} masalah koneksi (lihat baris ❌).\n`
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  bad(`Gagal menghubungi ${url}: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
