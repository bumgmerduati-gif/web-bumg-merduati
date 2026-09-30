import { config } from "dotenv";
import { join } from "node:path";

config({ path: join(process.cwd(), ".env.local") });
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const headers = { apikey: key, Authorization: `Bearer ${key}` };

// 1) Cari satu gambar asli dari tabel mana pun yang punya image_url
async function findImage() {
  for (const t of ["posts", "gallery", "hero_slides", "programs", "team_members"]) {
    try {
      const r = await fetch(`${url}/rest/v1/${t}?select=image_url&not.image_url.is.null&limit=1`, { headers });
      if (!r.ok) continue;
      const rows = await r.json();
      if (rows?.[0]?.image_url) return rows[0].image_url;
    } catch {}
  }
  return null;
}

const imageUrl = await findImage();
if (!imageUrl) { console.log("❌ Tidak ada gambar ditemukan untuk diuji"); process.exit(1); }
console.log("📷 Gambar uji :", imageUrl);

// 2) Ambil original
const orig = await fetch(imageUrl);
const origBuf = Buffer.from(await orig.arrayBuffer());
console.log(`   original   : HTTP ${orig.status}, ${orig.headers.get("content-type")}, ${origBuf.length} bytes`);

// 3) Ubah ke endpoint render/image dan minta lebar 320 + kualitas 75
if (!imageUrl.includes("/storage/v1/object/")) {
  console.log("⚠️  URL bukan bentuk /storage/v1/object/ — tidak bisa diuji render");
  process.exit(1);
}
const renderUrl = imageUrl.replace("/storage/v1/object/", "/storage/v1/render/image/") + "?width=320&quality=75";
console.log("🔬 URL uji    :", renderUrl);
const rend = await fetch(renderUrl);
const rendBuf = Buffer.from(await rend.arrayBuffer());
const contentType = rend.headers.get("content-type") || "";
console.log(`   hasil      : HTTP ${rend.status}, ${contentType}, ${rendBuf.length} bytes`);

if (rend.ok && contentType.startsWith("image/")) {
  console.log("\n✅ IMAGE TRANSFORMATION TERSEDIA");
  console.log(`   Gambar berhasil ditransformasi: ${origBuf.length} → ${rendBuf.length} bytes (${Math.round((1 - rendBuf.length / origBuf.length) * 100)}% lebih kecil @320px)`);
  process.exit(0);
} else {
  console.log("\n❌ IMAGE TRANSFORMATION TIDAK TERSEDIA / DITOLAK");
  console.log("   Pesan server:");
  console.log("   " + rendBuf.toString("utf8").slice(0, 500));
  process.exit(2);
}
