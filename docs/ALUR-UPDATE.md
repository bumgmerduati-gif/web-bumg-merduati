# SOP Update & Perbaikan Website BUMG Gampong Merduati

> Prinsip kerja: **perbaiki & uji di lokal dulu → commit → push ke `main`.**
> Push ke `main` memicu GitHub Actions untuk build produksi + deploy FTP ke `public_html`
> (atau rilis manual lewat zip bila perlu). Perubahan di laptop tidak merusak situs publik
> sampai di-push/di-upload.

- Situs live: `https://bumgmerduati.com`
- Admin: `https://bumgmerduati.com/admin`
- Hosting: **DomaiNesia cPanel — Hosting Nimbus Go** (server `padova.id.rapidplex.com`, IP `202.155.137.52`)
  - cPanel user: `bumgmerd` (home `/home/bumgmerd`)
  - Document root domain: `/home/bumgmerd/public_html`
  - Akun FTP deploy untuk GitHub Actions: **`deploy@bumgmerduati.com`** → path `/home/bumgmerd/public_html`
    (FTP root langsung berada di dalam `public_html`)
- Database/konten: **Supabase cloud** (`cumuajyvmoactlaozedc.supabase.co`)
- Upload gambar: PHP `public_html/api/upload.php` + token di
  `/home/bumgmerd/bumg-upload-config.php`
- AI berita: PHP `public_html/api/generate-news.php` + konfigurasi
  `/home/bumgmerd/bumg-ai-config.php` (API key Gemini + token; lihat
  `docs/BERITA-AI-PHP.md`)

> ⚠️ **Jangan memakai akun FTP lain** yang path-nya bukan `/home/bumgmerd/public_html`
> (mis. akun lama `admin@bumgmerduati.com` yang menunjuk ke
> `/home/bumgmerd/bumgmerduati.com/public_html`). Akun seperti itu membuat upload
> bersarang ke `.../public_html/public_html` dan situs live tidak berubah.

---

## Dua jenis perubahan

| Yang diubah | Perlu build + upload ulang? |
| --- | --- |
| **Isi konten** lewat `/admin` (edit berita/profil/galeri/program yang sudah ada, pengumuman, dokumen, info) | **Tidak** — langsung tampil karena data dibaca dari Supabase |
| **Konten baru** yang punya halaman detail (`/berita/<id>/`, `/program/<id>/`, `/team/<id>/`, `/unit-usaha/<id>/`) | **Ya** — halaman detail statis, harus dicetak ulang |
| **Tampilan/kode** (`src/`, `public/`, CSS, dsb.) | **Ya** |

---

## A. Update konten lewat admin (tanpa build)

1. Buka `https://bumgmerduati.com/admin/` → login.
2. Ubah / tambah data → **Simpan**.
3. Halaman daftar (`/berita/`, `/program/`, `/galeri/`, dst.) langsung berubah
   (hard refresh `Ctrl+Shift+R` bila perlu).
4. **Jika menambah artikel/berita/program/tim BARU** → halaman detailnya belum ada.
   Lanjutkan ke bagian C (build + upload ulang) agar `/berita/<id-baru>/` ikut dibuat.

> Catatan khusus "Pengurus BUMG": daftar pengurus membaca tabel `team_members`
> (sama dengan **Profil Tim / Anggota**). Kelola nama pengurus dari sana.
> Tabel lama `bumg_management` sudah tidak dipakai (tinggal fallback kosong).

---

## B. Update tampilan / kode di lokal

Persiapan (sekali per sesi):

```bash
cd "/run/media/imunandar/New Volume/10_Projects/web-BUMG Merduati"
npm run dev          # http://localhost:3000
# bila ingin uji upload gambar lokal (opsional):
php -S 127.0.0.1:8080 -t public
```

Alur kerja:

1. Reproduksi masalah/ubah tampilan di `http://localhost:3000`.
2. Edit berkas di `src/` (atau `public/` untuk gambar/aset statis).
3. Cek cepat:
   ```bash
   npm run typecheck
   npm run lint          # warning boleh, error jangan
   npm test
   ```
4. Pratinjau mode statis (opsional tapi disarankan):
   ```bash
   npm run build         # hanya untuk pratinjau lokal, JANGAN untuk rilis
   python3 -m http.server 4321 --directory out
   # buka http://127.0.0.1:4321
   ```
5. Jika sudah puas → lanjut bagian C.

### Peta cepat berkas

| Yang mau diubah | Berkas |
| --- | --- |
| Halaman tertentu | `src/app/<nama-halaman>/page.tsx` + `*Client.tsx` |
| Navbar / Footer | `src/components/Navbar.tsx`, `src/components/Footer.tsx` |
| Beranda | `src/components/home/*.tsx` |
| Panel admin | `src/components/admin/*.tsx`, `src/app/admin/page.tsx` |
| Login / sesi | `src/lib/auth.ts`, `src/app/login/` |
| Pengurus (sumber nama) | `src/components/admin/TeamManager.tsx`, `src/lib/pengurus.ts` |
| Upload gambar | `src/lib/uploadMedia.ts`, `public/api/upload.php` |
| SEO / canonical | `src/lib/seo.ts`, `src/app/layout.tsx` |
| Konfigurasi build | `next.config.ts`, `.env.production` |

---

## C. Rilis ke hosting live (DomaiNesia)

### Otomatis lewat GitHub Actions (utamakan)

1. Pastikan secret GitHub sudah diisi (Settings → Secrets and variables → Actions):
   `FTP_HOST`, `FTP_USER`, `FTP_PASS`, `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_UPLOAD_TOKEN`, opsional
   `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_N8N_WEBHOOK_URL`
   (produksi: `https://bumgmerduati.com/api/generate-news.php`),
   `NEXT_PUBLIC_N8N_WEBHOOK_TOKEN` (sama dengan token di `bumg-ai-config.php`).
   - `FTP_USER` = `deploy@bumgmerduati.com` (akun FTP dengan path `/home/bumgmerd/public_html`).
   - Disarankan set **Repository variable** `FTP_SERVER_DIR=/` agar target upload pasti
     (akun FTP deploy sudah ter-chroot langsung di `public_html`).
2. Commit lalu push ke `main`:
   ```bash
   git add -A && git commit -m "deskripsi perubahan"
   git push origin main
   ```
3. Pantau tab **Actions → Deploy to Domainesia**. Workflow membuat `.env.production` dari
   secrets, menjalankan `npm run build:prod`, menjalankan **preflight FTP** (membatalkan
   upload bila folder tujuan tidak berisi `index.html` + `_next`/`.htaccess`), sync FTP,
   lalu memverifikasi `https://bumgmerduati.com/deploy-version.txt` sama dengan commit
   yang di-deploy.
4. Bila langkah verifikasi gagal, berarti file sudah ter-upload tetapi bukan ke dokumen root
   situs live. Periksa akun/host FTP dan folder tujuan; bila folder tujuan perlu dipaksa,
   set repository variable `FTP_SERVER_DIR` (untuk akun deploy sekarang: `/`). Untuk
   deployment pertama ke folder yang benar-benar kosong, set sementara
   `FTP_ALLOW_EMPTY_TARGET=1`.

### Manual (cadangan)

```bash
npm run build:prod
```

Perintah ini:
- memuat **`.env.production`** (mengalahkan `.env.local` dev, sehingga
  `NEXT_PUBLIC_UPLOAD_ENDPOINT=/api/upload.php` yang tersemat — bukan localhost),
- menjalankan `test` + `typecheck` + `next build`,
- membuat **`bumg-merduati-domanesia.zip`** di root proyek (siap upload).

Lalu:

1. Login cPanel → **File Manager** → buka **`public_html`**.
2. (Disarankan) backup: compress/unduh isi lama dulu bila ingin bisa rollback.
3. Klik **Upload** → pilih `bumg-merduati-domanesia.zip` → tunggu selesai.
4. Klik kanan zip → **Extract** → tujuan `/public_html` → Overwrite bila diminta.
5. Hapus zip dari `public_html`.
6. **JANGAN** hapus folder `public_html/uploads/` — foto hasil upload admin ada di sana.
   Folder `bumg-upload-config.php` dan `bumg-ai-config.php` tetap di
   `/home/bumgmerd` (di luar `public_html`).
7. Cek live:
   ```bash
   curl -sS -o /dev/null -w '%{http_code}\n' https://bumgmerduati.com/
   curl -sS -o /dev/null -w '%{http_code}\n' https://bumgmerduati.com/berita/
   curl -sS -o /dev/null -w '%{http_code}\n' https://bumgmerduati.com/tidak-ada/   # harus 404
   ```
8. Hard refresh browser (`Ctrl+Shift+R`).

### Rollback cepat

- Simpan zip versi sebelumnya setiap rilis; untuk kembali, upload + Extract zip lama.
- Atau kembalikan kode di repo: `git revert HEAD` (bila perubahan sudah di-commit),
  lalu `npm run build:prod` dan upload ulang.

---

## D. Data & database (Supabase)

- Login admin baru & data konten tersimpan di Supabase cloud.
- Skrip SQL sekali jalan ada di `supabase/` (jalankan di **Supabase → SQL Editor**):
  - `supabase/fix_upload_urls.sql` — ubah URL foto lama `127.0.0.1:8080` → `https://bumgmerduati.com`.
  - `supabase/cleanup_bumg_management.sql` — kosongkan tabel lama `bumg_management`.
- Cek koneksi & tabel: `npm run check:supabase`.
- Backup berkala: Supabase Dashboard → Table Editor → export CSV, atau Database → Backups.

---

## E. Upload gambar dari admin

- Endpoint: `POST https://bumgmerduati.com/api/upload.php` (token di header `X-Upload-Token`).
- Gambar disimpan di `public_html/uploads/`, URL publik `https://bumgmerduati.com/uploads/<file>`.
- Konfigurasi server: `/home/bumgmerd/bumg-upload-config.php` (token sama dengan
  `NEXT_PUBLIC_UPLOAD_TOKEN` di `.env.production`). Jangan taruh di dalam `public_html`.
- Jika upload gagal:
  - cek `public_html/uploads` permission 755 dan bisa ditulis PHP,
  - cek isi `bumg-upload-config.php` (token harus sama persis),
  - cek PHP aktif di cPanel (MultiPHP Manager, PHP 8.x).

---

## F. Aturan emas

1. Rilis live utama lewat **push ke `main`** (GitHub Actions memakai `npm run build:prod`). Bila manual: `npm run build:prod` → upload zip → Extract. Jangan upload folder proyek.
2. Jangan pernah meng-upload `node_modules/`, `src/`, `.env.local`, `.env.production`, `.git/`, atau `supabase/`.
3. Isi konten lewat `/admin`; tampilan lewat kode.
4. Jangan hapus `public_html/uploads/` atau folder `api/` saat update.
5. Satu perbaikan = satu commit dengan pesan jelas (bila memakai git).
6. Simpan zip rilis lama untuk rollback.
7. Domain, SSL (Let's Encrypt), email (`info@bumgmerduati.com`), dan DNS dikelola di cPanel DomaiNesia.
8. Setiap push ke `main` wajib dicek di tab **Actions** sampai langkah verifikasi live hijau.
9. Jangan memakai/mengganti `FTP_USER` ke akun yang path-nya bukan `/home/bumgmerd/public_html`.
   Jangan menempelkan password/token ke chat, issue, atau commit — simpan hanya di GitHub Secrets.
10. Ganti password FTP/token secara berkala (cPanel → FTP Accounts → Change Password, lalu update secret `FTP_PASS`).
