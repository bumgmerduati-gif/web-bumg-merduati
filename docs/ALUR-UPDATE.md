# SOP Update & Perbaikan Website Timang

> Prinsip kerja: **perbaiki & uji di lokal dulu → baru kirim ke website yang sudah publish.**
> Website live hanya berubah kalau Anda `git push`. Tidak ada perubahan lokal yang
> bisa merusak situs publik.

Situs live: `https://timang.or.id` · Admin: `https://timang.or.id/admin`
Repo: `git@github.com:imunvest-alt/web-organisasi-timang.git` (branch `main`)

---

## Peta alur (ringkas)

```
[0] SIAPKAN   →  git pull + npm install (bila perlu)
      ↓
[1] ULANGI BUG →  npm run dev  →  buka http://localhost:3000  →  munculkan errornya
      ↓
[2] TEMUKAN AKAR →  F12 (Console/Network) + grep → ketemu berkas & barisnya
      ↓
[3] PERBAIKI  →  edit berkas →  npm run lint / typecheck / test
      ↓
[4] UJI PRODUKSI →  npm run build  →  pratinjau http://127.0.0.1:4321   ← GATE
      ↓             (belum puas? ulangi [3]–[4] — situs publik TIDAK tersentuh)
[5] PUBLISH   →  git commit + git push  →  Cloudflare build otomatis (±2–4 menit)
      ↓
[6] CEK LIVE  →  buka https://timang.or.id  →  kalau rusak: ROLLBACK
```

**Kunci pengaman:** langkah [4] adalah gerbang. Apa pun yang belum lolos `npm run build`
dan pratinjau lokal, **jangan** dipush. Selama itu, situs publik aman.

---

## [0] Persiapan (sekali per sesi kerja)

Buka **VS Code** → **Terminal → New Terminal** (`Ctrl` + `` ` ``), lalu:

```bash
cd ~/projects/web-organisasi
git pull
```

- `git pull` = ambil perubahan terakhir dari GitHub (wajib kalau Anda pernah edit dari
  perangkat/cabang lain, agar tidak bentrok).
- Jalankan `npm install` **hanya** kalau ada perubahan `package.json`
  (biasanya Anda baru tahu setelah `git pull` menampilkan `package.json` berubah).

**Simpan di catatan aman (bukan di dalam repo):**
- Login admin: email `admin@timang.local` + password Anda (sudah diganti, bukan `admin123`)
- URL Deploy Hook Cloudflare
- Akses Supabase Dashboard + akun Cloudflare

---

## [1] Ulangi dulu errornya di lokal

```bash
npm run dev
```

Buka `http://localhost:3000` (terkadang juga `http://192.168.1.19:3000` untuk dicoba dari HP
di jaringan yang sama). Lakukan persis seperti pengunjung sampai muncul masalahnya.

Contoh yang mungkin Anda hadapi: form kontak gagal kirim · gambar galeri tidak tampil ·
tombol "Baca selengkapnya" 404 · filter program tidak jalan · terjemahan ID/EN error.

> Catatan mode dev: `npm run dev` memakai server (route `/api/*` hidup di sini).
> Hasil **build produksi** adalah situs statis — beberapa bug hanya muncul di mode statis.
> Karena itu langkah [4] tidak boleh dilewati.

**Laporkan bug dengan format ini** (agar mudah dilacak di commit message nanti):

```
URL            : https://timang.or.id/kontak/   (atau /kontak/ di lokal)
Langkah        : isi form → klik Kirim
Harapan        : muncul "Pesan terkirim"
Kenyataan      : muncul "Gagal mengirim pesan" / console error 401
Browser/alat   : Chrome desktop
```

---

## [2] Temukan akar masalahnya

**a. Lihat error di browser.** Tekan **F12** → tab **Console** (error merah) dan
**Network** (permintaan yang gagal, lihat status 4xx/5xx).

**b. Lihat log dev server.** Terminal tempat `npm run dev` berjalan akan menampilkan
stack trace. Salin pesan errornya.

**c. Cari berkasnya.** Di terminal baru:

```bash
cd ~/projects/web-organisasi
grep -rn "teks atau nama fungsi dari error" src/
```

**d. Peta cepat: "saya mau ubah X, berkasnya di mana?"**

| Yang mau diubah | Berkas |
| --- | --- |
| Halaman tertentu (mis. `/kontak`) | `src/app/kontak/page.tsx` (metadata/SEO) + `src/app/kontak/KontakPageClient.tsx` (tampilan) |
| Menu atas / navigasi | `src/components/Navbar.tsx` |
| Footer (semua halaman) | `src/components/Footer.tsx` |
| Beranda (hero, statistik, program) | `src/components/home/*.tsx` |
| Panel admin & form admin | `src/components/admin/*.tsx` + `src/app/admin/*/page.tsx` |
| Login / sesi admin | `src/lib/auth.ts`, `src/app/login/` |
| Terjemahan ID↔EN | `src/lib/translate.ts`, `src/components/Navbar.tsx` |
| SEO/canonical/judul halaman | `src/lib/seo.ts` |
| Peta (Leaflet) | `src/components/InterventionMap.tsx` |
| Kompresi & upload gambar | `src/lib/optimizeImage.ts`, `src/lib/uploadMedia.ts` |
| Logo/gambar statis | `public/` |
| Struktur database & izin (RBAC) | `supabase/*.sql` |

---

## [3] Perbaiki di lokal

Edit berkas yang dituju (langsung di VS Code). Setelah selesai, jalankan **tiga
pemeriksa cepat** — perbaiki dulu semua yang merah:

```bash
npm run lint        # gaya kode (warning boleh, error tidak)
npm run typecheck   # tipe TypeScript — ini yang paling sering menangkap bug
npm test            # 26 tes kontrak arsitektur
```

Kalau Anda menambah/mengubah halaman, tes di `tests/arch.test.mjs` akan menuntut
konsistensi (mis. gambar `loading="lazy"`, halaman punya metadata, sitemap terdaftar).
Itu memang sengaja — supaya tidak ada halaman "setengah jadi" yang lolos ke produksi.

**Tips:** saat menyuruh AI/developer lain memperbaiki, sertakan 3 hal:
(a) pesan error persisnya, (b) berkas yang relevan, (c) harapan Anda.
Jangan hanya "perbaiki website saya" — tanpa detail, perbaikan jadi menebak.

---

## [4] GATE — uji sebagai hasil produksi (JANGAN dilewati)

Situs live Anda adalah **hasil build statis**, bukan mode dev. Jadi uji seperti ini:

```bash
npm run build
```

Perintah ini otomatis menjalankan `test` + `typecheck` lalu `next build` → menghasilkan
folder **`out/`**. Kalau ada yang gagal, build berhenti di sini — **situs publik tetap aman**.

Kalau build sukses, jalankan pratinjau lokal (situs statis yang identik dengan live):

```bash
python3 -m http.server 4321 --directory out
```

Lalu buka **`http://127.0.0.1:4321`** dan periksa:

- [ ] Bug yang Anda perbaiki: **sudah tidak muncul** (ulangi langkah reproduksinya)
- [ ] Halaman lain yang mungkin terdampak (menu atas, footer, halaman daftar & detail)
- [ ] Gambar tampil semua (logo, galeri, foto berita)
- [ ] Path ngawur, mis. `http://127.0.0.1:4321/inimah/` → muncul **halaman 404** (bukan error putih)
- [ ] URL berakhiran `/` tetap jalan, mis. `/berita/` (jangan sampai jadi 404)
- [ ] Coba juga dari HP via jaringan lokal (`http://192.168.1.19:4321`)

Hentikan pratinjau dengan `Ctrl` + `C`.

**Belum puas? Kembali ke [3], perbaiki, ulangi [4].** Selama ini situs live tidak tersentuh
sama sekali — inilah inti prinsip "uji lokal dulu".

---

## [5] Kirim ke website (publish)

Hanya lakukan setelah langkah [4] lolos sepenuhnya.

**a. Periksa apa yang akan dikirim:**
```bash
git status
git diff --stat          # ringkasan berkas yang berubah
```
Pastikan hanya berkas yang Anda maksud. **Jangan** ada `.env.local`, `.env.production`,
`out/`, atau berkas kunci/rahasia di daftar.

**b. Simpan & kirim:**
```bash
git add -A
git commit -m "kontak: perbaiki pesan gagal terkirim karena sesi kedaluwarsa"
git push
```
Tulis commit message singkat yang menjelaskan **apa** & **kenapa** — ini catatan sejarah
perbaikan Anda (lihat riwayat dengan `git log --oneline`).

**c. Tunggu Cloudflare membangun ulang (±2–4 menit).**
Buka **dash.cloudflare.com → Workers & Pages → `web-organisasi-timang` → Deployments**
untuk memantau. Situs lama tetap melayani pengunjung sampai build baru **sukses** — jadi
tidak ada downtime. Kalau build gagal, live tetap versi lama; baca lognya, perbaiki,
push lagi.

---

## [6] Cek hasilnya di website

Buka **`https://timang.or.id`** (hard refresh: `Ctrl` + `Shift` + `R`) dan ulangi
langkah pengujian [4]. Cek cepat lewat terminal:

```bash
curl -sS -I https://timang.or.id/ | head -1
curl -sS -o /dev/null -w '%{http_code}\n' https://timang.or.id/berita/
curl -sS -o /dev/null -w '%{http_code}\n' https://timang.or.id/inimah/   # harus 404
```

**Kalau ada yang rusak dan Anda ingin segera kembali ke versi sebelumnya:**

1. **Cara tercepat — Rollback di Cloudflare:**
   Workers & Pages → `web-organisasi-timang` → **Deployments** → pilih deployment
   **sebelumnya** (yang masih hijau) → **Rollback**. Situs kembali seperti semula ±1 menit.
2. **Cara dari sisi kode** (agar riwayat tetap bersih):
   ```bash
   git revert HEAD      # membuat commit pembalik
   git push
   ```
3. **Panik total?** `git log --oneline` → cari hash commit terakhir yang baik →
   `git revert <hash>` → push. Kode tidak akan pernah hilang karena semuanya ada di GitHub.

---

## [7] Kalau yang diubah hanya ISI (bukan tampilan)

Berita, galeri, program, tim, partner, cerita dampak, teks "tentang", statistik —
**tidak perlu** langkah [3]–[5] sama sekali.

1. Masuk **`https://timang.or.id/admin`** → login (`admin@timang.local` + password Anda)
2. Tambah/ubah konten → **Simpan**
3. **Daftar** langsung berubah (situs membaca Supabase secara langsung)
4. Khusus **berita/artikel BARU**: halaman detailnya perlu build ulang →
   jalankan **Deploy Hook** supaya `/berita/<id-baru>/` ikut tercetak:
   ```bash
   curl -X POST "<url-deploy-hook>"
   ```
   Tunggu ±2–4 menit, lalu cek `/berita/<id-baru>/` sudah terbuka.
   *(Tanpa langkah ini, artikel muncul di daftar tapi halaman detailnya 404.)*

> Rencana penyempurnaan: menyambungkan Deploy Hook langsung ke panel admin agar
> otomatis terpanggil setiap kali Anda menyimpan berita.

---

## [8] Kalau yang diubah adalah konfigurasi (env var)

Nilai `NEXT_PUBLIC_*` **disematkan permanen** saat build, jadi urutannya:

1. Ubah di **Cloudflare**: Workers & Pages → `web-organisasi-timang` → **Settings →
   Environment variables** → Save
2. Ubah juga di repo lokal: `.env.local` **dan** `.env.production` (agar tidak beda dengan CI)
3. **Rebuild wajib** → Deployments → **Retry deployment**, atau panggil Deploy Hook
4. Verifikasi:
   ```bash
   npm run check:supabase     # koneksi, tabel, RPC RBAC, bucket media harus hijau
   ```

---

## Lampiran A — Daftar perintah (ringkas)

| Perintah | Fungsi |
| --- | --- |
| `git pull` | Ambil versi terbaru dari GitHub |
| `npm install` | Pasang dependensi (kalau `package.json` berubah) |
| `npm run dev` | Server pengembangan → `http://localhost:3000` |
| `npm run build` | **Gerbang**: test + typecheck + build → folder `out/` |
| `python3 -m http.server 4321 --directory out` | Pratinjau hasil build → `http://127.0.0.1:4321` |
| `npm test` | 26 tes kontrak arsitektur |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run lint` | Cek gaya kode (warning saja, bukan error) |
| `npm run check:supabase` | Verifikasi koneksi & data Supabase |
| `git status` / `git diff --stat` | Lihat apa yang akan dikirim |
| `git add -A && git commit -m "..." && git push` | Kirim ke website |
| `git log --oneline` | Riwayat perubahan |
| `git revert HEAD && git push` | Batalkan perubahan terakhir |

---

## Lampiran B — Troubleshooting

| Gejala | Penyebab & solusi |
| --- | --- |
| Build Cloudflare merah | Ada test/typecheck gagal. Reproduksi lokal: `npm run build`, perbaiki, push lagi. Live tetap versi lama (aman). |
| Situs live kosong / data lama | Env var Supabase hilang/berubah. Cek `npm run check:supabase`, lalu Settings → Environment variables → **rebuild**. |
| Artikel baru → 404 | Jalankan Deploy Hook (langkah [7]). |
| `/berita/` jadi 404 | `trailingSlash` / struktur `out/` berubah. Cek `next.config.ts` & `wrangler.jsonc`. |
| Gambar tidak muncul | Path salah atau berkas belum ada di `public/`. Cek F12 → Network. |
| Tidak bisa login admin | Password salah → reset via SQL Supabase (lihat catatan Anda). Terkunci 10 menit setelah 8× gagal. |
| `npm run dev` error aneh | Hapus cache: `rm -rf .next` lalu `npm run dev` lagi. |
| Git menolak push | Jalankan `git pull --rebase` dulu, selesaikan konflik, lalu `git push`. |
| Ingin mulai dari bersih | `git stash` (simpan) atau `git checkout -- .` (buang perubahan lokal yang belum di-commit). |

---

## Lampiran C — Aturan emas (hafalkan ini)

1. **`npm run build` sebelum `git push`.** Tidak ada pengecualian.
2. **Situs publik hanya berubah lewat `git push`.** Bereksperimenlah dengan tenang di lokal.
3. **Isi konten lewat `/admin`; tampilan lewat kode.** Jangan campur.
4. **Jangan pernah meng-commit** `.env.local`, `.env.production`, `out/`, password, atau URL Deploy Hook.
5. **Satu perbaikan = satu commit** dengan pesan yang jelas. Jangan gabung 5 perubahan dalam 1 commit — sulit dilacak.
6. **Kalau ragu, rollback dulu** (Cloudflare → Deployments → Rollback), bukan panik mengedit langsung di produksi.
7. **Backup data Supabase** sesekali (Dashboard → Table Editor → export).
8. Kalau memakai AI/developer lain: beri **pesan error + berkas + harapan**, minta dia menjalankan `npm run build` sebelum menyerahkan hasil.