# Upload Gambar ke Hosting DomaiNesia (`public_html/uploads/`)

Sejak perubahan ini:

- **Gambar baru** (JPG/PNG/WebP, maks 2 MB setelah kompresi klien) dan **video**
  berita (MP4/WebM, maks 50 MB per file) diunggah ke `public_html/uploads/`
  melalui endpoint PHP `public_html/api/upload.php`.
- **URL publik** hasil upload (`https://bumgmerduati.com/uploads/<nama-file>`) disimpan
  ke kolom gambar di **Supabase** seperti biasa.
- **URL lama** yang sudah tersimpan di Supabase (termasuk URL Supabase Storage dan
  `/recovery-media/...`) **tidak diubah** dan tetap tampil normal.
- Berkas non-gambar (PDF laporan, dokumen, GeoJSON, logo SVG) tetap memakai Supabase
  Storage sebagai fallback.

## 1. File yang terlibat

| File | Fungsi |
| --- | --- |
| `public/api/upload.php` | Endpoint PHP penerima upload (POST, validasi MIME asli, gambar maks 2 MB / video maks 50 MB, nama file acak aman, CORS, token `X-Upload-Token`, respons JSON `{ success, url, type }`) |
| `public/uploads/.htaccess` | Proteksi folder upload: matikan directory listing + cegah eksekusi skrip |
| `src/lib/uploadMedia.ts` | Helper frontend: kompresi klien → `FormData` ke endpoint PHP → ambil `url`; fallback Supabase untuk non-gambar/bucket lain |
| `deploy/domanesia/bumg-upload-config.example.php` | Contoh konfigurasi token/site_url untuk server (disalin ke luar `public_html`) |
| `.env.example`, `.env.local`, `.env.production` | `NEXT_PUBLIC_UPLOAD_ENDPOINT`, `NEXT_PUBLIC_UPLOAD_TOKEN` |
| `src/app/admin/page.tsx`, `ProgramManager.tsx`, `InitiativesManager.tsx`, `LogoManager.tsx` | Memakai helper `uploadMedia` terpusat (tidak upload langsung ke Supabase untuk gambar) |

## 2. Konfigurasi token

Token sudah dibuat di `.env.local` dan `.env.production` (`NEXT_PUBLIC_UPLOAD_TOKEN`).
Nilai yang sama harus dipasang di server, pilih salah satu:

**A. Berkas konfigurasi di luar `public_html` (disarankan, mudah di cPanel):**

1. Salin `deploy/domanesia/bumg-upload-config.example.php` menjadi
   `/home/<user-cpanel>/bumg-upload-config.php` (sejajar dengan `public_html`, **bukan**
   di dalamnya).
2. Isi `token` dengan nilai `NEXT_PUBLIC_UPLOAD_TOKEN` dari `.env.production`.
3. `site_url` = `https://bumgmerduati.com` (dipakai untuk URL publik gambar).
4. Di cPanel File Manager, atur permission berkas `600`.

**B. Environment variable server** (jika hosting menyediakan):
`BUMG_UPLOAD_TOKEN`, opsional `BUMG_SITE_URL`, `BUMG_UPLOAD_ORIGINS`.

> Catatan keamanan: `NEXT_PUBLIC_UPLOAD_TOKEN` ikut tersemat di bundel JS sehingga bisa
> dilihat pengunjung. Token + CORS + validasi tipe + nama file acak adalah lapisan
> penjaga sederhana; autentikasi admin tetap diatur oleh login/RBAC aplikasi dan RLS
> Supabase. Jangan memakai token ini untuk data rahasia.

## 3. Deploy ke cPanel DomaiNesia

1. `npm run build` (menghasilkan `out/` termasuk `out/api/upload.php` dan
   `out/uploads/.htaccess`).
2. Upload isi `out/` ke `public_html` (lihat `docs/PUBLISH-DOMANESIA.md`). Pastikan
   folder/file berikut ada:
   - `public_html/api/upload.php`
   - `public_html/uploads/` (dengan `.htaccess`)
3. Buat `/home/<user-cpanel>/bumg-upload-config.php` berisi token yang sama.
4. Izin folder & berkas (cPanel File Manager → Permissions, atau SSH):
   ```bash
   chmod 755 public_html/uploads
   chmod 644 public_html/uploads/.htaccess public_html/api/upload.php
   # jika PHP tetap gagal menulis (beberapa paket memakai user berbeda):
   # chmod 775 public_html/uploads
   ```
   Pemilik folder sebaiknya user cPanel (bukan root). Jangan gunakan `777`.
5. Cek ekstensi PHP: minimal PHP 7.4/8.x dengan `fileinfo` (standar di cPanel).
   Pastikan `upload_max_filesize` dan `post_max_size` di MultiPHP INI Editor ≥ 2M/8M.
6. Uji endpoint via curl (ganti token):
   ```bash
   curl -i -X POST https://bumgmerduati.com/api/upload.php \
     -H "X-Upload-Token: <token>" \
     -F "file=@foto.jpg"
   ```
   Respons sukses:
   `{"success":true,"url":"https://bumgmerduati.com/uploads/img_....jpg",...}`
   lalu buka URL tersebut di browser.

## 4. Uji di lokal

Butuh PHP CLI (tersedia di banyak Linux/macOS; Windows: XAMPP/Laragon).

1. Build lalu jalankan server PHP untuk `out/`:
   ```bash
   npm run build
   php -S 127.0.0.1:8080 -t out
   ```
2. Buat `bumg-upload-config.php` di root proyek (otomatis dicari oleh
   `out/api/upload.php` karena satu tingkat di atas folder `out/`) berisi token dari
   `.env.local`:
   ```php
   <?php return [
     'token' => '<NEXT_PUBLIC_UPLOAD_TOKEN dari .env.local>',
     'site_url' => 'http://127.0.0.1:8080',
     'allowed_origins' => ['http://localhost:8080', 'http://127.0.0.1:8080'],
   ];
   ```
   (File ini sudah di-`.gitignore`, jangan di-commit.)
3. Buka `http://127.0.0.1:8080/admin/` → login → upload foto (galeri/berita/slide).
   Karena halaman dan endpoint same-origin di `:8080`, `NEXT_PUBLIC_UPLOAD_ENDPOINT=/api/upload.php`
   langsung bekerja. Pastikan gambar tampil dari `http://127.0.0.1:8080/uploads/...`
   dan baris database Supabase menyimpan URL tersebut.
4. Uji manual endpoint:
   ```bash
   curl -i -X POST http://127.0.0.1:8080/api/upload.php \
     -H "X-Upload-Token: <token>" -F "file=@foto.jpg"
   # tanpa token → 401; file .php/.svg → 415; >2MB → 413
   ```
5. Jika ingin menguji `npm run dev` (port 3000), jalankan PHP server terpisah
   (`php -S 127.0.0.1:8080 -t out`) dan set sementara
   `NEXT_PUBLIC_UPLOAD_ENDPOINT=http://127.0.0.1:8080/api/upload.php` di `.env.local`
   (CORS sudah mengizinkan `http://localhost:3000`). Kembalikan ke `/api/upload.php`
   sebelum build produksi.

## 5. Batasan & catatan

- Endpoint menerima `image/jpeg`, `image/png`, `image/webp` (dideteksi dari isi
  file via `finfo`, bukan ekstensi) maksimal 2 MB, serta `video/mp4` / `video/webm`
  maksimal 50 MB (header container ikut diverifikasi). `optimizeImage` di klien sudah
  mengecilkan foto >250 KB ke WebP/JPEG sebelum dikirim; QRIS sengaja tidak dikompres
  sehingga file >2 MB akan ditolak dengan pesan jelas.
- Untuk video, pastikan konfigurasi PHP hosting `upload_max_filesize` dan
  `post_max_size` minimal **55M** (DomaiNesia dapat diatur lewat `.user.ini` di
  `public_html/` atau panel hosting). Tanpa itu upload video akan ditolak server
  sebelum mencapai skrip.
- Foto lama di Supabase Storage tetap dimuat dari URL aslinya; tidak ada migrasi atau
  rewrite URL lama.
- Menghapus data di admin tidak menghapus file fisik di `public_html/uploads/` (sama
  seperti perilaku lama terhadap storage); bersihkan manual bila perlu.
- Saat deploy ulang, **jangan menimpa folder `public_html/uploads/`** dengan isi `out/`
  yang kosong (zip dari `out/` tidak berisi foto lama, tetapi ekstrak biasa hanya
  menambah/menimpa file sehingga foto lama tetap aman; hindari menghapus folder dulu).
