# Web BUMG Gampong Merduati

Situs statis (Next.js 16 App Router, `output: "export"`) untuk **BUMG Gampong Merduati**,
Pidie Jaya, Aceh. Konten dikelola lewat panel `/admin` yang menulis ke **Supabase**
(Postgres + RLS + RPC RBAC). Hasil build adalah folder `out/` — tanpa server — sehingga
ditayangkan di hosting cPanel **DomaiNesia** (`public_html`).

- Domain produksi: `https://bumgmerduati.com` (`NEXT_PUBLIC_SITE_URL`)
- Project Supabase: `https://cumuajyvmoactlaozedc.supabase.co`
- Mode fallback: bila Supabase tidak dipasang, situs jalan dari `public/recovery-data/*.json` + `localStorage`

> 📘 **Mau mengubah/memperbaiki situs yang sudah publish?** Ikuti
> **[`docs/ALUR-UPDATE.md`](docs/ALUR-UPDATE.md)** — SOP langkah demi langkah
> (uji lokal → pratinjau build → push → rollback bila perlu).
>
> 🖼️ **Upload gambar baru ke hosting cPanel DomaiNesia** (`public_html/uploads/`):
> lihat **[`docs/UPLOAD-DOMANESIA.md`](docs/UPLOAD-DOMANESIA.md)**.
>
> 📰 **Form berita cepat 4W+1H + AI**: produksi memakai endpoint PHP
> **[`docs/BERITA-AI-PHP.md`](docs/BERITA-AI-PHP.md)**. Panduan n8n (opsional)
> ada di **[`docs/BERITA-N8N.md`](docs/BERITA-N8N.md)**.

## Menjalankan di lokal

```bash
npm install
cp .env.example .env.local   # isi NEXT_PUBLIC_SUPABASE_URL + ANON_KEY
npm run dev                  # http://localhost:3000
```

Presedensi env saat build: `.env.production.local` > `.env.local` > `.env.production` > `.env`.
Nilai `NEXT_PUBLIC_*` **disematkan permanen** ke bundel `out/`, jadi pastikan `.env.local`
sudah benar sebelum build.

| Variabel | Wajib | Contoh |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ya (mode online) | `https://cumuajyvmoactlaozedc.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ya (mode online) | anon key (publik, diamankan RLS) |
| `NEXT_PUBLIC_SITE_URL` | ya | `https://bumgmerduati.com` |
| `NEXT_PUBLIC_FORCE_LOCAL` | tidak | `0` (normal) / `1` (paksa data lokal) |

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi ke `out/` (menjalankan `prebuild`: test + typecheck) |
| `npm test` | Smoke test kontrak arsitektur (`node:test`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:bundle` | Regenerasi bundel SQL `supabase/RUN-ALL-BUMG*.sql` |
| `npm run check:supabase` | Verifikasi koneksi, tabel, RPC RBAC, bucket media |
| `npm run check:image-transform` | Cek transformasi gambar dari storage |

## Deploy produksi (DomaiNesia + GitHub Actions)

Setiap push ke `main` otomatis menjalankan `.github/workflows/deploy.yml`:
`npm ci` → menyusun `.env.production` dari GitHub Secrets → `npm run build:prod` →
preflight folder FTP → sync `out/` ke `/home/bumgmerd/public_html` → verifikasi
`https://bumgmerduati.com/deploy-version.txt` sama dengan commit yang di-deploy.

- Panduan lengkap + daftar secrets: **[`docs/PUBLISH-DOMANESIA.md`](docs/PUBLISH-DOMANESIA.md)**
- SOP update harian: **[`docs/ALUR-UPDATE.md`](docs/ALUR-UPDATE.md)**
- Akun FTP deploy: `deploy@bumgmerduati.com` (path `/home/bumgmerd/public_html`)

### Menerbitkan konten baru

`dynamicParams = false` (static export): halaman detail `/berita/<id>/`, `/program/<id>/`,
`/team/<id>/` hanya dibuat untuk id yang ada **saat build**. Setelah menambah artikel
baru lewat `/admin`, push perubahan kecil / jalankan ulang workflow **Deploy to
Domainesia** agar halaman detail baru ikut tercetak. Situs tetap membaca data terbaru
dari Supabase di sisi klien, sehingga daftar berita langsung berubah; hanya halaman
detail artikel baru yang butuh build ulang.

### Rilis manual (cadangan)

```bash
npm run build:prod          # menghasilkan bumg-merduati-domanesia.zip
```

Lalu cPanel → File Manager → `public_html` → Upload zip → Extract (Overwrite).
Jangan hapus `public_html/uploads/` atau `public_html/api/`.

## Sebelum go-live

- Ganti password admin default melalui panel RBAC (seed lokal memakai hash `admin123`).
- Jalankan `supabase/rls_hardening_bumg.sql` agar policy RLS tidak lagi `using (true)`.
  Opsional (disarankan): `supabase/auth_bridge.sql` + `NEXT_PUBLIC_BUMG_AUTH_MODE=supabase`
  untuk memakai Supabase Auth (bcrypt) sebagai verifikasi login.
- Pastikan `npm run check:supabase` hijau **dan** policy RLS sudah diketatkan (lihat `supabase/`).
- Periksa `https://bumgmerduati.com/robots.txt` dan `/sitemap.xml` setelah domain aktif.
- `public/.htaccess` (nosniff, `X-Frame-Options: DENY`, referrer policy, HSTS, CSP, cache) dipakai Apache/LiteSpeed DomaiNesia.
