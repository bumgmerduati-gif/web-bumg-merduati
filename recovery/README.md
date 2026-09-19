# Pemulihan Data — LSM Timang (`web-organisasi`)

## 1. Akar masalah kenapa website jadi kosong

| Bukti | Hasil |
| --- | --- |
| `.env.local` → `NEXT_PUBLIC_SUPABASE_URL=https://yagfjztcgeqoamfypeag.supabase.co` | **NXDOMAIN** (dicek lewat `dns.google` & `cloudflare-dns` → `Status: 3`) |
| Uji REST `https://yagfjztcgeqoamfypeag.supabase.co/rest/v1/` | tidak ada respons (`000`) |
| Histori `.env.local` (snapshot VS Code 22 Agu, 26 Agu) | URL + key **identik** dengan sekarang → bukan salah ketik |
| `https://api.supabase.com/` (kontrol) | resolve normal → jaringan Anda **tidak** bermasalah |

**Kesimpulan:** project Supabase yang dulu menyimpan materi **sudah tidak ada lagi**
(deleted/paused, sehingga DNS-nya hilang). Karena semua konten (hero slides, program,
berita, tim, partner, tentang, statistik, pengaturan) disimpan di Supabase, website
tampil kosong dan log browser menampilkan `TypeError: Failed to fetch` di setiap query.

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

Karena project Supabase lama mati, situs ini sekarang memakai **fallback lokal
otomatis**: setiap query Supabase yang gagal (`Failed to fetch`) langsung dilayani
dari salinan data pemulihan yang dibundel di aplikasi — tanpa perlu mengubah satu
pun halaman. Mekanismenya (di `src/lib/`):

| File | Peran |
| --- | --- |
| `supabaseClient.ts` | `export const supabase` — Proxy hybrid: `from()`/`storage`/`channel` dialihkan ke versi hybrid |
| `clientBase.ts` | Klien Supabase asli + `isDeadRemote()` (deteksi host lama NXDOMAIN → remote dilewati, tanpa menunggu timeout) |
| `clientBuilder.ts` | Query builder: remote dulu, otomatis fallback lokal bila remote gagal/kosong |
| `clientStorage.ts` | Storage hybrid: URL host mati ditulis ulang ke `/recovery-media/...` |
| `clientFlags.ts` | `NEXT_PUBLIC_FORCE_LOCAL=1` atau `localStorage timang-force-local=1` → paksa lokal |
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

**Untuk kembali permanen ke Supabase baru** (opsional, bila ingin data tersentral):

1. **Buat project Supabase baru** di <https://supabase.com/dashboard>.
2. **Isi `.env.local`** dengan kredensial project baru:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://<ref-baru>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxx
   ```

3. **Buat `recovery/seed.sql` untuk host baru** (mengganti `{{SUPABASE_URL}}`):

   ```bash
   node recovery/build-seed.js https://<ref-baru>.supabase.co
   ```

4. **Jalankan SQL** itu: Supabase Dashboard → SQL Editor → tempel isi
   `recovery/seed.sql` → **Run**. Skrip ini bersifat *idempoten*: membuat tabel,
   mengaktifkan RLS + policy anon, membuat bucket `media`/`reports`, mengisi data,
   dan menyinkronkan sequence `id`.
   > Jalankan juga skrip tambahan di `supabase/*.sql` bila Anda butuh tabel lain
   > (`gallery`, `stories`, `reports`, `initiatives`, `approach`, dll.).
5. **Upload media**:

   ```bash
   node recovery/upload-media.js
   ```

   (atau manual: unggah semua isi `recovery/media-vscode/` ke bucket `media`,
   nama file **harus sama persis**).
6. **Restart dev server** lalu buka <http://localhost:3000>.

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
