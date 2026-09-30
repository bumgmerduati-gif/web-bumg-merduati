# Web Organisasi — Yayasan Timang

Situs statis (Next.js 16 App Router, `output: "export"`) untuk Yayasan/LSM Timang.
Konten dikelola lewat panel `/admin` yang menulis ke **Supabase** (Postgres + RLS + RPC RBAC).
Hasil build adalah folder `out/` — tanpa server — sehingga ditayangkan di Cloudflare Pages.

- Domain produksi: `https://timang.or.id` (`NEXT_PUBLIC_SITE_URL`)
- Project Supabase: `https://yagfjztcgeqoamfypeag.supabase.co`
- Mode fallback: bila Supabase tidak dipasang, situs jalan dari `public/recovery-data/*.json` + `localStorage`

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

## Deploy ke Cloudflare Pages

1. Push repo ini ke GitHub/GitLab.
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pilih repo.
3. Isi konfigurasi build:
   - **Build command**: `npm run build`
   - **Build output directory**: `out`
   - **Node version**: dari `.nvmrc` (22) — bisa juga set variabel `NODE_VERSION=22`
4. Set environment variable (Production **dan** Preview):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_FORCE_LOCAL=0`
5. Deploy pertama → uji di `https://<project>.pages.dev`.
6. **Custom domains** → *Set up a domain* → `timang.or.id` (dan `www`). Karena zona DNS
   `timang.or.id` sudah di Cloudflare, CNAME dibuat otomatis; hapus record lama (mis. Google Sites).
7. Bila kanonik dipilih `timang.or.id`, arahkan `www` → apex lewat **Rules → Redirect Rules**.

### Tanpa Git (unggah artefak langsung)

```bash
npm run build
npx wrangler pages deploy out --project-name timang
```

Cara ini tidak butuh env var di dashboard (nilainya sudah tersemat saat build lokal),
tetapi setiap perubahan konten harus di-build & unggah ulang manual.

### Menerbitkan konten baru

`dynamicParams = false` (static export): halaman detail `/berita/<id>/`, `/program/<id>/`,
`/team/<id>/` hanya dibuat untuk id yang ada **saat build**. Jadi setelah menambah atau
mengubah artikel lewat `/admin`, jalankan ulang deploy lewat **Deploy Hook**
(*Settings → Builds → Add deploy hook*) agar halaman detail baru ikut tercetak:

```bash
curl -X POST "https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/<token>"
```

Situs tetap membaca data terbaru dari Supabase di sisi klien, sehingga daftar berita
langsung berubah; hanya halaman detail artikel baru yang butuh build ulang.

## Sebelum go-live

- Ganti password admin (seed awal `admin123`) melalui panel RBAC.
- Pastikan `npm run check:supabase` hijau.
- Periksa `https://timang.or.id/robots.txt` dan `/sitemap.xml` setelah domain aktif.
- `public/_headers` (nosniff, `X-Frame-Options: DENY`, referrer policy) otomatis dipakai Cloudflare Pages.
