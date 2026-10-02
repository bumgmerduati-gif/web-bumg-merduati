# Web Organisasi — Yayasan Timang

Situs statis (Next.js 16 App Router, `output: "export"`) untuk Yayasan/LSM Timang.
Konten dikelola lewat panel `/admin` yang menulis ke **Supabase** (Postgres + RLS + RPC RBAC).
Hasil build adalah folder `out/` — tanpa server — sehingga ditayangkan di Cloudflare Pages.

- Domain produksi: `https://timang.or.id` (`NEXT_PUBLIC_SITE_URL`)
- Project Supabase: `https://yagfjztcgeqoamfypeag.supabase.co`
- Mode fallback: bila Supabase tidak dipasang, situs jalan dari `public/recovery-data/*.json` + `localStorage`

> 📘 **Mau mengubah/memperbaiki situs yang sudah publish?** Ikuti
> **[`docs/ALUR-UPDATE.md`](docs/ALUR-UPDATE.md)** — SOP langkah demi langkah
> (uji lokal → pratinjau build → push → rollback bila perlu).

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
| `NEXT_PUBLIC_SUPABASE_URL` | ya (mode online) | `https://yagfjztcgeqoamfypeag.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ya (mode online) | anon key (publik, diamankan RLS) |
| `NEXT_PUBLIC_SITE_URL` | ya | `https://timang.or.id` |
| `NEXT_PUBLIC_FORCE_LOCAL` | tidak | `0` (normal) / `1` (paksa data lokal) |

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi ke `out/` (menjalankan `prebuild`: test + typecheck) |
| `npm test` | 26 smoke test kontrak arsitektur (`node:test`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run check:supabase` | Verifikasi koneksi, tabel, RPC RBAC, bucket media |
| `npm run check:image-transform` | Cek transformasi gambar dari storage |

## Deploy ke Cloudflare (Workers Static Assets)

Repo ini sudah menyertakan `wrangler.jsonc` yang menunjuk hasil export Next.js:

```jsonc
"assets": { "directory": "./out", "html_handling": "auto-trailing-slash", "not_found_handling": "404-page" }
```

Artinya situs statis diunggah sebagai aset Worker (tanpa Worker script), `/berita/`
dilayani dari `out/berita/index.html`, dan request tak cocok dijawab `out/404.html`.

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Import a repository** → pilih repo.
2. **Build command**: `npm run build` · **Deploy command**: `npx wrangler deploy`
   (Preview command biarkan default; *Enable Preview builds* dan *Cloudflare Access* boleh dibiarkan mati).
3. **Environment variables** (Settings → Environment variables) — isi sebelum build:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_FORCE_LOCAL=0`
   Nilai `NEXT_PUBLIC_*` disematkan saat build; kalau diisi belakangan, ubah lalu redeploy.
4. Deploy pertama → uji di `https://web-organisasi-timang.<subdomain>.workers.dev`.
5. **Settings → Domains & Routes → Add → Custom Domain** → `timang.or.id` (lalu `www`).
   Karena zona DNS `timang.or.id` sudah di Cloudflare, record dibuat otomatis; hapus record lama (Google Sites).
6. Bila kanonik `timang.or.id`, arahkan `www` → apex lewat **Rules → Redirect Rules**.

`public/_headers` (nosniff, `X-Frame-Options: DENY`, referrer policy) tetap dihormati
karena ikut ter-export ke `out/_headers`.

### Tanpa Git (deploy dari laptop)

```bash
npm run build
npx wrangler deploy     # membaca wrangler.jsonc → mengunggah isi out/
```

Cara ini tidak butuh env var di dashboard (nilainya sudah tersemat saat build lokal),
tetapi setiap perubahan konten harus di-build & unggah ulang manual.

### Menerbitkan konten baru

`dynamicParams = false` (static export): halaman detail `/berita/<id>/`, `/program/<id>/`,
`/team/<id>/` hanya dibuat untuk id yang ada **saat build**. Jadi setelah menambah atau
mengubah artikel lewat `/admin`, jalankan ulang deploy lewat **Deploy Hook**
(*Settings → Builds → Deploy Hooks*) agar halaman detail baru ikut tercetak:

```bash
curl -X POST "<url-deploy-hook>"
```

URL Deploy Hook sudah cukup sebagai kredensial (tanpa header Authorization), jadi
perlakukan seperti rahasia: simpan di tempat aman, jangan ditulis di kode repo.

Situs tetap membaca data terbaru dari Supabase di sisi klien, sehingga daftar berita
langsung berubah; hanya halaman detail artikel baru yang butuh build ulang.

## Sebelum go-live

- Ganti password admin (seed awal `admin123`) melalui panel RBAC.
- Pastikan `npm run check:supabase` hijau.
- Periksa `https://timang.or.id/robots.txt` dan `/sitemap.xml` setelah domain aktif.
- `public/_headers` (nosniff, `X-Frame-Options: DENY`, referrer policy) otomatis dipakai Cloudflare Pages.
