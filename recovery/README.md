# Pemulihan Data — LSM Timang (`web-organisasi`)

> **Status terbaru (26 Sep 2026) — koneksi cloud SUDAH PULIH.** Anon key baru
> diterima project `yagfjztcgeqoamfypeag` (`.env.local` + `.env.production`,
> `NEXT_PUBLIC_FORCE_LOCAL=0`), jadi situs kembali membaca data & media dari
> Supabase (posts 7 baris, gallery 67, about_content 10, dst.) dan fallback
> lokal hanya jadi jaring pengaman. Verifikasi kapan pun:
> `npm run check:supabase`. Isi §1–§2 di bawah tetap berguna sebagai catatan
> insiden dan inventaris data hasil pemulihan.

## 1. Akar masalah kenapa website jadi kosong

| Bukti | Hasil |
| --- | --- |
| DNS `yagfjztcgeqoamfypeag.supabase.co` | **resolve normal** → `104.18.38.10` (Cloudflare) |
| Uji REST `https://yagfjztcgeqoamfypeag.supabase.co/rest/v1/` (dengan anon key di `.env.local`) | `401` `{"message":"Invalid API key"}` → **project hidup, tapi key anon tidak valid** |
| Histori `.env.local` (snapshot VS Code 22–26 Agu) | URL + key **identik** dengan sekarang → key lama memang sudah tidak dipakai lagi |
| `https://api.supabase.com/` (kontrol) | resolve normal → jaringan Anda **tidak** bermasalah |

**Kesimpulan:** project Supabase **masih hidup** (bukan deleted/paused — DNS & REST
merespons). Akar masalahnya adalah **key anon `NEXT_PUBLIC_SUPABASE_ANON_KEY` di
`.env.local` sudah dicabut/diarahkan ulang (revoked/rotated)**, sehingga setiap request
klien kembali `401 Invalid API key` yang supabase-js laikkan sebagai `TypeError:
Failed to fetch` → aktivasi fallback lokal.

Untuk kembali ke data remote: ganti `NEXT_PUBLIC_SUPABASE_ANON_KEY` dengan key anon
**valid yang baru** (key yang Anda miliki saat ini). Jika isi DB sudah kosong (project
pernah dihapus lalu dibuat kembali dengan ref yang sama), jalankan `recovery/seed.sql`
lewat SQL Editor + `recovery/upload-media.js` untuk mengisi ulang.

Menghapus folder `.next` **tidak** menghilangkan data — `.next` hanya cache build.
Bukti: materi Anda masih bisa direkonstruksi dari cache browser (bagian di bawah).

Ringkasan aturan: **penghapusan `.next` = aman. Data konten = 100% di Supabase (remote).**

---

## 2. Hasil pemulihan (dari cache browser)

Sumber: `~/.config/Code/Partitions/vscode-browser/Cache/Cache_Data` (Simple Browser VS Code,
kondisi terakhir ± 3 September).

| Tabel | Baris | Tabel | Baris |
| --- | --- | --- | --- |
| `hero_slides` | 5 | `about_content` | 1 |
| `programs` | 1 | `approach_items` | 4 |
| `posts` | 4 | `company_info` | 1 |
| `post_tags` | 28 | `site_settings` | 3 |
| `tags` | 22 | `stats` | 1 |
| `team_members` | 6 | `partners` | 4 |

**Media: 16 dari 20 file** berhasil dipulihkan utuh (gambar valid, sudah diverifikasi
dengan `file`) dan disimpan di `recovery/media-vscode/` dengan **nama asli** agar URL
di database tetap cocok.

4 file yang belum pulih (semuanya dipakai `posts`, perlu di-upload ulang manual):

```
media/1787701236745_zakat.png
media/1787701327038_sumur.jpg
media/1787702663632_puwoe.jpg
media/1787702796466_RO.jpg
```

Tabel yang **tidak** tertangkap cache (halaman terkait belum dibuka di Simple Browser,
jadi tidak ada salinan lokal) — perlu diisi ulang lewat `/admin`:

```
gallery, gallery_categories, stories, reports, contact_messages,
donation_info, intervention_areas, initiatives, capaian_stats
```

---

## 3. Website sekarang TAMPIL dari data lokal (perbaikan darurat sudah aktif)

Karena key anon di `.env.local` tidak valid (lihat tabel di §1), setiap query Supabase
klien kembali `401`/`Failed to fetch` dan langsung dilayani oleh **fallback lokal
otentikasi**: data pemulihan yang dibundel di aplikasi — tanpa perlu mengubah satu
pun halaman. Mekanismenya (di `src/lib/`):

| File | Peran |
| --- | --- |
| `supabaseClient.ts` | `export const supabase` — Proxy hybrid: `from()`/`storage`/`channel` dialihkan ke versi hybrid |
| `clientBase.ts` | Klien Supabase asli + `isDeadRemote()` (deteksi host lama NXDOMAIN → remote dilewati, tanpa menunggu timeout) |
| `clientBuilder.ts` | Query builder: remote dulu, otomatis fallback lokal bila remote gagal/kosong |
| `clientStorage.ts` | Storage hybrid: URL host mati ditulis ulang ke `/recovery-media/...` |
| `clientFlags.ts` | Saklar mode lokal: `NEXT_PUBLIC_FORCE_LOCAL=1` (atau env Supabase kosong) → paksa lokal. Saklar lama per-browser `timang-force-local` tidak dipakai lagi dan sisa nilainya dibersihkan otomatis. |
| `localFallback.ts` | Pemuatan JSON + penulisan ulang URL media + override `localStorage` |
| `localQuery.ts` | Mesin query lokal (`select/eq/in/order/limit/range/single`, join `post_tags→tags`, `insert/update/upsert/delete` tersimpan di `localStorage`) |

Data yang dibundel: `public/recovery-data/*.json` (12 tabel) + `public/recovery-media/*`
(16 gambar). **Terverifikasi tampil** (headless Chrome): hero "KEDALAMAN SUMUR" dkk,
berita (Puwoe Seumangat, Revitalisasi Sumur, Zakat Mal), program "Rehabilitas Sumur
Pasca Bencana", 6 anggota tim, 4 partner, halaman tentang/kontak/donasi/program/berita.

Yang **masih kosong dan memang tidak punya salinan lokal** (perlu diisi ulang lewat
`/admin` — tersimpan di `localStorage` browser pengunjung sampai Supabase baru ada):
galeri (`gallery`), `stories`, `reports`, `donation_info`, `intervention_areas`,
`initiatives`, `capaian_stats`, `gallery_categories`, `contact_messages`.
Halaman `/admin` tetap bisa dipakai menambah/mengubah data (mode lokal).

**Untuk kembali ke data remote** (project `yagfjztcgeqoamfypeag` sudah hidup,
tidak perlu buat project baru):

1. **Ganti key anon yang tidak valid** → tempelkan key anon **valid** Anda ke
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` di `.env.local` (host URL tidak perlu diubah).
2. **Jika isi DB masih ada** → cukup *restart dev server* (`npm run dev`); situs akan
   membaca data remote langsung dan fallback otomatis tidak lagi dipakai.
3. **Jika isi DB kosong** (project pernah dihapus/dibuat ulang dengan ref yang sama)
   → isi ulang:
   - `node recovery/build-seed.js https://yagfjztcgeqoamfypeag.supabase.co`
   - Supabase Dashboard → SQL Editor → tempel `recovery/seed.sql` → **Run**
     (idempoten: `create if not exists` + `on conflict do nothing`).
   - `node recovery/upload-media.js` (unggah 16 file ke bucket `media`, nama sama persis).
   - *Restart dev server* lalu buka <http://localhost:3000>.

   > Jalankan juga skrip di `supabase/*.sql` bila butuh tabel tambahan
   > (`gallery`, `stories`, `reports`, `initiatives`, `approach`, dll.).

---

## 4. Skrip di folder ini

| Skrip | Fungsi |
| --- | --- |
| `extract-cache.js` | Ekstrak seluruh response REST + media dari cache Chromium. `node recovery/extract-cache.js [cacheDir] [label]` |
| `list-entries.js` | Daftar semua entri cache + jumlah baris JSON (audit). |
| `inventory.js` | Baca `places.sqlite` + `localStorage` Firefox untuk inventaris endpoint/media. |
| `build-seed.js` | Hasilkan `seed.sql` (skema + data + RLS + storage) untuk project baru. |
| `upload-media.js` | Upload `media-vscode/` ke bucket Supabase baru. |
| `report-missing.js` | Bandingkan media yang direferensikan vs yang pulih. |

Catatan teknis ekstraksi: payload REST di cache Chromium tersimpan sebagai **raw
DEFLATE** (bukan gzip berheader), sehingga didekompresi dengan `zlib.inflateRawSync`
pada offset `1f 8b` + 10 byte. Payload gambar disimpan mentah dan diambil lewat
signature file (`ff d8 ff`, `89 50 4e 47`, dst).

---

## 5. Pencegahan ke depan

- Aktifkan **backup terjadwal** di Supabase (Database → Backups) atau rutin
  `pg_dump` jadwal mingguan.
- Simpan salinan `.env.local` di password manager (project ref saja tidak cukup).
- Tambahkan menu **Export JSON** di `/admin` supaya materi bisa diunduh berkala.
