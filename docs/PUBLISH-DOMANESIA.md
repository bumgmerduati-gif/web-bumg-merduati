# Publish ke Hosting DomaiNesia (cPanel)

Proyek ini adalah **situs statis** (Next.js `output: "export"`, `trailingSlash: true`).
Hasil build ada di folder `out/` dan **tidak membutuhkan Node.js atau MySQL** di hosting.
Semua data konten dibaca langsung dari Supabase (cloud) di sisi browser. Satu-satunya
komponen server-side adalah endpoint PHP upload gambar `public_html/api/upload.php`
(lihat `docs/UPLOAD-DOMANESIA.md`).

DomaiNesia (paket Web Hosting dengan cPanel) dapat menayangkannya dengan mengunggah
isi `out/` ke `public_html`.

## 1. Build + uji lokal

Untuk rilis ke situs live, gunakan **satu perintah** yang memuat `.env.production`
(mengalahkan nilai dev di `.env.local`) lalu membungkus hasilnya jadi zip:

```bash
npm install
npm run build:prod
```

Perintah itu menjalankan `npm test` + `npm run typecheck` + `next build`, lalu
membuat **`bumg-merduati-domanesia.zip`** di root proyek. Jangan pakai `npm run build`
biasa untuk rilis: `.env.local` (endpoint upload `127.0.0.1:8080`) menang atas
`.env.production` dan nilainya bisa tersemat ke `out/`.

Pastikan:

- `.env.production` berisi kredensial Supabase yang benar.
- `NEXT_PUBLIC_SITE_URL=https://bumgmerduati.com`.
- `NEXT_PUBLIC_UPLOAD_ENDPOINT=/api/upload.php` dan `NEXT_PUBLIC_UPLOAD_TOKEN`
  terisi (token server diatur terpisah — lihat `docs/UPLOAD-DOMANESIA.md`).
- Build selesai tanpa error → folder `out/` terbentuk ulang dan bersih.

Pratinjau lokal:

```bash
python3 -m http.server 4321 --directory out
# buka http://127.0.0.1:4321
```

Untuk menguji upload gambar (butuh eksekusi PHP), jalankan sebagai gantinya:

```bash
php -S 127.0.0.1:8080 -t out
```

Cek: beranda, `/berita/`, `/admin/`, gambar, upload foto baru, dan path acak
(mis. `/tidak-ada/`) → 404.

## 2. Berkas khusus hosting Apache

- `public/.htaccess` disalin otomatis ke `out/.htaccess`. Isinya:
  - `ErrorDocument 404 /404.html`
  - Header keamanan + CSP (padanan `public/_headers` yang hanya berlaku di Cloudflare)
  - Redirect HTTPS dan `www` → non-www
  - MIME `application/json` & `application/geo+json`
  - Aturan cache (`_next/static` immutable, HTML `no-cache`)
- `public/_headers` boleh tetap ada (diabaikan di Apache, dipakai bila kembali ke Cloudflare).
- `wrangler.jsonc` tidak dipakai di DomaiNesia.
- `public/api/upload.php` → `public_html/api/upload.php` (endpoint upload gambar; butuh PHP).
- `public/uploads/.htaccess` → `public_html/uploads/.htaccess` (folder gambar baru).
- Panduan lengkap upload gambar + token: `docs/UPLOAD-DOMANESIA.md`.

## 3. Upload ke cPanel DomaiNesia

1. Kompres **isi** folder `out/` (bukan folder `out`-nya) menjadi zip:
   - Di file manager: buka `out/`, pilih semua item, compress → `bumg-merduati.zip`.
   - **Pastikan `.htaccess` ikut** (aktifkan *Show Hidden Files* di cPanel File Manager
     atau gunakan FTP/FileZilla).
   - Atau dari terminal:
     ```bash
     (cd out && zip -r ../bumg-merduati-domanesia.zip .)
     ```
2. Login cPanel (`https://bumgmerduati.com/cpanel` atau `https://namadomain:2083`).
3. Buka **File Manager** → masuk ke `public_html`.
4. Hapus file bawaan hosting (`default.html`, `index.php`, `index.html` lama) bila ada.
5. Upload zip → klik kanan → **Extract** ke `public_html`.
6. Hapus zip setelah selesai.
7. Pastikan `index.html` dan `.htaccess` berada **langsung di dalam `public_html`**,
   bukan di subfolder `out/`.

Alternatif: upload isi `out/` via FTP/FileZilla (port 21 + FTPS) ke `/public_html`.

## 4. Domain, DNS, dan SSL

- Jika domain diarahkan ke DomaiNesia: gunakan nameserver dari DomaiNesia di registrar,
  atau arahkan A record `@` dan `www` ke IP server hosting DomaiNesia.
- Jika sebelumnya domain memakai proxy Cloudflare: matikan proxy (DNS only) atau
  pindahkan nameserver; jangan biarkan Cloudflare tetap menjadi origin.
- Aktifkan **SSL/TLS Status → AutoSSL / Let's Encrypt** di cPanel untuk `bumgmerduati.com`
  dan `www.bumgmerduati.com`, lalu aktifkan **Force HTTPS Redirect**
  (`.htaccess` juga sudah melakukan redirect).
- Tunggu propagasi DNS (bisa hingga 24–48 jam).

## 5. Verifikasi setelah live

```bash
curl -sS -I https://bumgmerduati.com/ | head -20
curl -sS -o /dev/null -w '%{http_code}\n' https://bumgmerduati.com/berita/   # 200
curl -sS -o /dev/null -w '%{http_code}\n' https://bumgmerduati.com/inimah/   # 404
curl -sS https://bumgmerduati.com/robots.txt | head
curl -sS https://bumgmerduati.com/sitemap.xml | head
```

Periksa header keamanan (`x-frame-options`, `content-security-policy`, `strict-transport-security`),
gambar tampil, login `/admin` berhasil, dan simpan data ke Supabase berhasil.

## 6. Update konten & rilis berikutnya

- **Konten lewat `/admin`** (berita, program, galeri, dll.) langsung tersimpan ke Supabase.
  Daftar konten berubah otomatis karena dibaca di sisi klien.
- **Halaman detail baru** (`/berita/<id>/`, `/program/<id>/`, `/team/<id>/`) bersifat statis
  (`dynamicParams = false`). Setelah menambah artikel/program/tim baru, **wajib build ulang**
  dan unggah ulang isi `out/` ke `public_html` agar halaman detail baru ikut tercetak.

### Auto-deploy lewat GitHub Actions

Setiap push ke branch `main` menjalankan `.github/workflows/deploy.yml`:
`npm ci` → membuat `.env.production` dari GitHub Secrets → `npm run build:prod` →
sync FTP ke DomaiNesia → memverifikasi `deploy-version.txt` di situs live.

Isi **Settings → Secrets and variables → Actions → Secrets**:

| Secret | Nilai |
| --- | --- |
| `FTP_HOST` | host FTP DomaiNesia (`ftp.bumgmerduati.com` / `202.155.137.52`) |
| `FTP_USER` | **`deploy@bumgmerduati.com`** — akun FTP dengan path `/home/bumgmerd/public_html` |
| `FTP_PASS` | password akun `deploy@bumgmerduati.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://cumuajyvmoactlaozedc.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key Supabase (nilai sama dengan `.env.production` lokal) |
| `NEXT_PUBLIC_UPLOAD_TOKEN` | token upload (nilai sama dengan `.env.production` lokal) |
| `NEXT_PUBLIC_SITE_URL` | opsional, default `https://bumgmerduati.com` |

> ⚠️ **Jangan memakai akun FTP yang path-nya bukan `/home/bumgmerd/public_html`.**
> Akun lama `admin@bumgmerduati.com` diarahkan ke
> `/home/bumgmerd/bumgmerduati.com/public_html`; upload lewat akun itu akan bersarang di
> `.../public_html/public_html` dan situs live tidak berubah. Buat/hapus akun FTP di
> cPanel → **FTP Accounts** dan pastikan kolom **Path** berakhir di `/public_html`.

**Repository variables** (Settings → Secrets and variables → Actions → tab **Variables**):

| Variable | Nilai | Keterangan |
| --- | --- | --- |
| `FTP_SERVER_DIR` | `/` | Disarankan. Akun `deploy@bumgmerduati.com` sudah ter-chroot langsung di `public_html`, jadi target upload adalah `/`. Tanpa ini workflow mendeteksi otomatis. |
| `FTP_ALLOW_EMPTY_TARGET` | `1` | Hanya untuk deployment pertama ke folder docroot yang benar-benar masih kosong. Hapus lagi setelah ada `index.html`. |

Workflow menjalankan **preflight FTP** sebelum upload: root FTP harus berisi `index.html` +
(`_next` atau `.htaccess`), atau folder `public_html` yang isinya memenuhi syarat tersebut.
Bila tidak, deploy dibatalkan dengan pesan jelas — mencegah upload bersarang ke folder salah.
Setelah upload, workflow memverifikasi `https://bumgmerduati.com/deploy-version.txt` sama
dengan commit yang di-deploy. Bila verifikasi gagal, periksa akun/host FTP dan folder tujuan.
Folder `public_html/uploads/` tidak dihapus oleh sync FTP.

### Rilis manual (cadangan)

1. `npm run build:prod` di lokal (sekaligus membuat `bumg-merduati-domanesia.zip`)
2. upload zip ke `public_html` → **Extract** (Overwrite). Jangan hapus folder `uploads/` di
   server agar foto yang diupload lewat admin tetap aman.
3. cek live: `curl -sS -o /dev/null -w '%{http_code}\n' https://bumgmerduati.com/`

- Simpan salinan versi lama zip sebelum menimpa untuk rollback manual.
- Folder `out/uploads/` hanya berisi foto dari masa pengembangan; folder
  `public_html/uploads/` di server bisa berisi lebih banyak foto upload admin dan
  tidak ikut terhapus saat Extract (zip tidak menghapus berkas yang tidak ada di dalamnya).
