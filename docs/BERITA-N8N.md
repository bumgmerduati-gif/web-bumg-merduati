# Form Berita 4W+1H + AI via Webhook n8n

> **Produksi di DomaiNesia:** jalur yang dipakai adalah **endpoint AI PHP**
> (`public/api/generate-news.php`) karena n8n lokal (`localhost:5678`) tidak
> bisa dipanggil oleh situs publik. Lihat panduan lengkap di
> [`docs/BERITA-AI-PHP.md`](./BERITA-AI-PHP.md). Dokumen ini tetap berguna bila
> nanti n8n dipindahkan ke VPS/n8n Cloud dengan URL HTTPS publik.

Fitur ini menambahkan form input berita cepat di halaman **Admin → Berita**
(`src/components/admin/NewsAiForm.tsx`) dengan dukungan **multi-file media**
(banyak gambar + video sekaligus). Berita tetap disimpan memakai kolom yang
sudah ada: `title`, `content`, `image_url`, `credit`, ditambah kolom opsional
`media` (jsonb) berisi array `{ "type": "image" | "video", "url": "https://..." }`.

Bila kolom `media` belum ada di Supabase, form otomatis menyimpan tanpa kolom
itu (berita tetap terbit dan tampil memakai `image_url`). Untuk mengaktifkan
galeri multi-media di situs, tambahkan kolomnya:

```sql
alter table public.posts add column if not exists media jsonb not null default '[]'::jsonb;
```

## 1. Dua mode input

| Mode | Kolom yang diisi | Alur |
| --- | --- | --- |
| **Otomatis (4W+1H + AI)** | `What`, `Who`, `Where`, `When`, `How`, `Media` (gambar + video) | Semua media diunggah ke hosting → payload 4W+1H + `media` dikirim ke webhook n8n → AI menulis `title` + `content` → hasil disimpan ke `posts` |
| **Manual (cadangan tanpa AI)** | `Judul Berita`, `Ringkasan/Caption`, `Isi Berita`, `Media` (gambar + video) | Semua media diunggah ke hosting → konten dikirim ke webhook n8n bila URL tersedia → bila webhook kosong/gagal, berita **langsung disimpan** ke Supabase |

Batasan media: JPG/PNG/WebP (maks 10, dikompres klien hingga ±2 MB) dan
MP4/WebM (maks 3, masing-masing 50 MB), total maksimal 12 item per berita.
Gambar pertama dipakai sebagai `image_url` (gambar utama) agar daftar berita dan
berita lama tetap kompatibel. Form tambah/edit berita di `PostsManager` juga
memakai komponen `MediaPicker` yang sama.

Catatan Mode Manual: karena tabel `posts` tidak punya kolom `summary`, ringkasan
disimpan sebagai paragraf pembuka bercetak tebal di kolom `content`.

## 2. Alur saat form dikirim

1. **Validasi** kolom wajib + setiap file media (tipe, jumlah, ukuran video).
2. **Upload tiap media** ke endpoint hosting lewat `uploadMediaFiles()`
   (`FormData`, gambar dikompres klien, header `X-Upload-Token`) → menerima URL
   publik absolut `https://<domain>/uploads/<file>` untuk gambar dan video.
3. **Kirim JSON** ke webhook n8n (`Content-Type: application/json`, opsional
   header `X-Webhook-Token`) berisi `media` + `image_url` utama.
4. **Simpan ke Supabase** tabel `posts` (kecuali n8n sudah mengembalikan
   `{ "saved": true }`, artinya workflow n8n sendiri yang menyimpan).
5. Tag otomatis (`autoTagPost`) dijalankan bila tersedia, lalu daftar berita
   di admin di-refresh.

Loading state ditampilkan bertahap: *Mengunggah foto…* → *AI n8n sedang menulis…*
→ *Menyimpan berita ke Supabase…*, dan pesan sukses/error berbahasa Indonesia.

### Draft otomatis Mode Otomatis

Semua isian Mode Otomatis (`What`–`How` + file media) disimpan otomatis sebagai
draft di browser admin (`localStorage` untuk daftar & teks, `IndexedDB` untuk file
media). Mendukung banyak draft (maksimal 20, terbaru di atas):

- Saat halaman ditutup/di-refresh atau n8n sedang tidak aktif, draft tetap ada.
- Daftar **Draft Tersimpan** tampil di atas form. Setiap item menampilkan judul
  singkat (`What`), waktu diperbarui, jumlah media, serta tombol **Edit** dan
  **Hapus**.
- Klik **Edit** untuk memuat draft (termasuk file media) ke form dan mengubahnya
  kapan saja. Setelah dibuka, perubahan berikutnya tersimpan otomatis.
- Tombol **+ Berita Baru** mengosongkan form untuk membuat berita baru tanpa
  menghapus draft lama.
- Tombol **Hapus Draft** menghapus draft yang sedang diedit beserta media draft.
- Draft aktif terhapus otomatis setelah berita berhasil diterbitkan.
- Jika file media terlalu besar untuk kuota browser, isian teks tetap tersimpan
  dan muncul peringatan bahwa media perlu dipilih ulang.
- Draft hanya tersimpan di browser/perangkat tersebut dan belum dikirim ke
  Supabase atau n8n sampai tombol terbitkan ditekan.

## 3. Konfigurasi environment

Di Next.js, variabel yang disematkan ke bundel klien harus berawalan
`NEXT_PUBLIC_`. Karena itu `next.config.ts` menerima **kedua nama** (nama `VITE_*`
dari permintaan awal dipetakan otomatis):

| Variabel yang diminta | Variabel Next.js (dipakai kode) | Keterangan |
| --- | --- | --- |
| `VITE_UPLOAD_ENDPOINT` | `NEXT_PUBLIC_UPLOAD_ENDPOINT` | Default `/api/upload.php` (same-origin). Boleh URL penuh `https://bumgmerduati.id/api/upload.php` |
| `VITE_UPLOAD_TOKEN` (opsional) | `NEXT_PUBLIC_UPLOAD_TOKEN` | Harus sama dengan token di `bumg-upload-config.php` server |
| `VITE_N8N_WEBHOOK_URL` | `NEXT_PUBLIC_N8N_WEBHOOK_URL` | Produksi: `https://bumgmerduati.com/api/generate-news.php` (endpoint PHP). Alternatif n8n: `https://n8n.domainanda.id/webhook/upload-berita` |
| `VITE_N8N_WEBHOOK_TOKEN` (opsional) | `NEXT_PUBLIC_N8N_WEBHOOK_TOKEN` | Dikirim sebagai header `X-Webhook-Token` ke n8n |

Prioritas: bila `VITE_*` diisi, nilainya menang; jika kosong dipakai
`NEXT_PUBLIC_*`; jika keduanya kosong dipakai default. Setelah mengubah nilai,
**build ulang** (`npm run build`) karena nilainya tertanam di bundel statis.

Semua variabel sudah ditambahkan ke `.env.example`, `.env.local`, dan
`.env.production` (nilai webhook masih kosong — isi sebelum deploy).

> Token `NEXT_PUBLIC_*` terlihat di JS publik; ini hanya penjaga sederhana.
> Autentikasi admin tetap mengandalkan login/RBAC dan RLS Supabase. Jangan
> pernah menaruh API key AI (OpenAI/DeepSeek) di `.env` frontend — simpan di
> kredensial node n8n.

## 4. Kontrak payload ke webhook n8n

### Mode Otomatis

```json
{
  "mode": "otomatis",
  "4w1h": {
    "what": "Pelatihan pengelolaan sampah organik",
    "who": "Pengurus BUMG, kelompok PKK, 30 peserta",
    "where": "Balai Gampong Merduati",
    "when": "Sabtu, 20 Desember 2026 pukul 09.00 WIB",
    "how": "Sambutan, praktik pembuatan kompos, diskusi kelompok"
  },
  "image_url": "https://bumgmerduati.id/uploads/img_20261217_xxxx.png",
  "media": [
    { "type": "image", "url": "https://bumgmerduati.id/uploads/img_20261217_xxxx.png" },
    { "type": "video", "url": "https://bumgmerduati.id/uploads/vid_20261217_yyyy.mp4" }
  ],
  "source": "admin-web-bumg-merduati",
  "submitted_at": "2026-12-17T02:00:00.000Z"
}
```

### Mode Manual

```json
{
  "mode": "manual",
  "manual": {
    "title": "Judul Berita",
    "summary": "Ringkasan / caption",
    "content": "Isi berita lengkap"
  },
  "image_url": "https://bumgmerduati.id/uploads/img_20261217_xxxx.png",
  "media": [
    { "type": "image", "url": "https://bumgmerduati.id/uploads/img_20261217_xxxx.png" }
  ],
  "source": "admin-web-bumg-merduati",
  "submitted_at": "2026-12-17T02:00:00.000Z"
}
```

## 5. Bentuk respons webhook yang diterima frontend

Frontend cukup fleksibel membaca respons n8n. Yang disarankan:

```json
{
  "post": {
    "title": "Judul hasil AI",
    "content": "<p>Isi berita HTML atau teks polos</p>",
    "credit": "BUMG Merduati"
  }
}
```

Bentuk lain yang juga dikenali:

- `{ "title": "...", "content": "..." }` (langsung di root)
- `{ "data": { ... } }`, `{ "result": { ... } }`, `{ "article": {...} }`,
  `{ "berita": {...} }`, `{ "json": {...} }`
- array (diambil item pertama), `{ "output": "teks/JSON" }`, `{ "text": "..." }`
- `{ "saved": true }` / `{ "already_saved": true }` — n8n sudah menyimpan sendiri
  ke Supabase; frontend tidak menyimpan ulang
- Kunci alternatif: `judul`, `headline`, `isi`, `body`, `html`, `excerpt`,
  `ringkasan`, `caption`

Konten HTML dari AI disanitasi (`sanitizeHtml`) sebelum disimpan/ditampilkan.
Teks polos otomatis diubah menjadi paragraf `<p>`.

## 5b. Berita baru tanpa rebuild (penting untuk static export)

Situs ini memakai `output: "export"`, jadi rute `/berita/<id>/` dan `/news/<id>/`
**hanya ada untuk id yang sudah diketahui saat build**. Berita yang dibuat dari
admin setelah build tidak otomatis punya folder statis, dan membukanya bisa
menghasilkan error *"missing param ... in generateStaticParams()"*.

Solusi yang dipakai:

- Tautan daftar berita, beranda, dan berita terkait sekarang mengarah ke
  **`/berita/detail/?id=<id>`** dan **`/news/detail/?id=<id>`** — halaman statis
  yang membaca id dari query dan mengambil berita dari Supabase di browser.
- URL lama `/berita/<id>/` yang sudah diekspor saat build tetap berfungsi
  (termasuk untuk SEO). Di hosting Apache, URL path lama yang **belum** punya
  folder statis dialihkan otomatis oleh `public/.htaccess` ke halaman query.
- Saat `next dev`, gunakan tautan dari daftar berita (bukan mengetik
  `/berita/<id>/` manual untuk id baru); rute path dinamis tetap terbatas pada
  id yang diketahui saat server dev dijalankan. Restart `npm run dev` setelah
  menambah berita bila ingin path lama ikut tersedia di dev.

Konsekuensi: untuk URL path-style + metadata SEO lengkap pada berita baru,
lakukan `npm run build` ulang dan unggah `out/` seperti biasa. Tanpa rebuild,
berita tetap bisa dibaca lewat URL query.

## 6. Contoh workflow n8n

### Perubahan yang perlu diperbarui di n8n

Perubahan frontend yang memengaruhi workflow n8n:

1. **Payload bertambah field `media`** berisi array URL absolut hasil upload
   hosting, contoh:
   ```json
   "media": [
     { "type": "image", "url": "https://bumgmerduati.id/uploads/img_xxx.jpg" },
     { "type": "video", "url": "https://bumgmerduati.id/uploads/vid_xxx.mp4" }
   ]
   ```
   `image_url` tetap dikirim dan berisi gambar utama (gambar pertama) agar
   kompatibel dengan workflow lama. Jika berita hanya berisi video, `image_url`
   bisa string kosong.
2. **Field lain tidak berubah**: `mode`, `4w1h`, `manual`, `source`,
   `submitted_at`, serta header `X-Webhook-Token`.
3. **Respons webhook** tetap harus mengembalikan salah satu:
   - `{ "post": { "title": "...", "content": "...", "image_url"?: "...", "media"?: [...], "credit"?: "..." } }`
     → frontend yang menyimpan ke Supabase. Jika `post.media` tidak diisi,
     frontend memakai `media` hasil upload dari payload secara otomatis.
   - `{ "saved": true }` → n8n sudah menyimpan sendiri ke Supabase; frontend
     tidak akan insert ulang.
   - Respons `{ "message": "Workflow was started" }` (default n8n tanpa node
     Respond) **tidak cukup** untuk Mode Otomatis karena frontend tidak menerima
     judul/isi berita.
4. **Draft tidak memengaruhi n8n**: draft hanya tersimpan di browser admin dan
   baru dikirim ke webhook saat tombol **Terbitkan dengan AI (n8n)** ditekan.

### Langkah workflow

1. **Webhook** (method `POST`, path `berita-bumg`, Respond: *Using 'Respond to Webhook' node*).
2. **IF** opsional: cek `$json.headers["x-webhook-token"]` sama dengan token.
3. **IF** `$json.body.mode === "otomatis"`:
   - **AI Agent / OpenAI / HTTP Request ke DeepSeek** dengan prompt yang menerima
     `body.4w1h` dan meminta output JSON `{ "title": "...", "content": "<p>...</p>" }`.
   - **Code / Set** node menyusun respons:
     ```js
     // Sesuaikan nama node "Webhook" dan "AI Agent" dengan workflow Anda.
     const body = $('Webhook').first().json.body;
     const ai = $json; // output dari node AI (title + content)
     const media = Array.isArray(body.media)
       ? body.media
           .filter((m) => m && typeof m.url === "string")
           .map((m) => ({ type: m.type === "video" ? "video" : "image", url: m.url }))
       : [];

     return [{
       json: {
         post: {
           title: ai.title || body.what || "Berita BUMG Merduati",
           content: ai.content || "",
           image_url: body.image_url || "",
           media,
         },
       },
     }];
     ```
4. **IF** `$json.body.mode === "manual"`:
   - Susun respons serupa dengan `title: body.manual.title`,
     `content: "<p><strong>" + ringkasan + "</strong></p>" + isi`, `image_url`,
     dan `media` dari `body.media`.
5. **Respond to Webhook** mengembalikan JSON `{ "post": ... }` di atas.
   (Alternatif: tambahkan node Supabase *Insert* di n8n lalu respond
   `{ "saved": true }`.)

Jika n8n yang menyimpan sendiri ke Supabase lewat node Supabase *Insert*,
tambahkan field berikut pada mapping kolom tabel `posts`:

| Kolom Supabase | Nilai dari payload (`body`) |
| --- | --- |
| `title` | Hasil AI (Mode Otomatis) atau `body.manual.title` |
| `content` | Hasil AI atau ringkasan + isi Mode Manual |
| `image_url` | `body.image_url` (gambar utama; boleh `null`) |
| `media` | `body.media` (array `{ type, url }`; kolom `jsonb` — lihat SQL di bagian atas) |
| `credit` | Opsional |

Jika kolom `posts.media` belum dibuat di Supabase, jangan insert kolom itu dari
n8n; cukup kembalikan `{ "post": { "title", "content", "image_url" } }` agar
frontend yang menyimpan berita (tanpa galeri media).

Jika API AI sedang kosong/bermasalah, pengurus tinggal beralih ke **Mode Manual**;
berita tetap dapat diterbitkan meski webhook n8n mati total.

## 7. File yang dibuat / diubah

| File | Perubahan |
| --- | --- |
| `src/components/admin/NewsAiForm.tsx` | **Baru** — form 4W+1H / manual, upload banyak media, kirim webhook, loading & notifikasi |
| `src/lib/newsAutomation.ts` | **Baru** — validasi media (gambar/video), susun payload + `media`, parsing respons n8n, timeout & error ramah, helper konten |
| `src/lib/newsDraft.ts` | **Baru** — kelola banyak draft Mode Otomatis (`localStorage` + `IndexedDB` per draft), termasuk edit/hapus/migrasi format lama |
| `src/components/admin/MediaPicker.tsx` | **Baru** — input multi-file dengan preview, indikator tipe, ukuran/nama, hapus per item, dan daftar media tersimpan saat edit |
| `src/components/MediaGallery.tsx` | **Baru** — galeri gambar+video di halaman detail `/berita` dan `/news` |
| `src/components/admin/PostsManager.tsx` | Menampilkan `NewsAiForm` di atas form tambah/edit berita lama; form lama memakai `MediaPicker` |
| `src/lib/uploadMedia.ts` | `uploadMediaItem`/`uploadMediaFiles` untuk gambar & video; `isHostedVideoFile` |
| `public/api/upload.php` | Menerima video MP4/WebM (maks 50 MB) selain gambar, mengembalikan `type` |
| `src/app/admin/page.tsx` | Tambah/edit berita menyimpan `media[]` + `image_url` utama, fallback bila kolom `media` belum ada |
| `src/types/index.ts` | `Post.media?: { type; url }[]` |
| `next.config.ts` | Alias `VITE_*` → `NEXT_PUBLIC_*` untuk endpoint upload, token, webhook n8n |
| `.env.example`, `.env.local`, `.env.production` | Tambah `NEXT_PUBLIC_N8N_WEBHOOK_URL`, `NEXT_PUBLIC_N8N_WEBHOOK_TOKEN` (dan alias `VITE_*`) |
| `tests/newsAutomation.test.mjs` | **Baru** — test unit payload, parsing respons, error webhook, dan normalisasi media multi-file |
| `tests/newsDraft.test.mjs` | **Baru** — test serialisasi/validasi draft lokal Mode Otomatis |

## 8. Cara pengujian

### Unit test & build

```bash
npm test
npm run typecheck
npm run build
```

### Uji lokal lengkap

1. Isi `.env.local`:
   ```env
   NEXT_PUBLIC_UPLOAD_ENDPOINT=/api/upload.php
   NEXT_PUBLIC_UPLOAD_TOKEN=<token-sama-dengan-bumg-upload-config.php>
   NEXT_PUBLIC_N8N_WEBHOOK_URL=https://<n8n-anda>/webhook-test/berita-bumg
   ```
2. Jalankan server PHP + frontend:
   ```bash
   php -S 127.0.0.1:8080 -t out
   ```
   dan buka `http://127.0.0.1:8080/admin/` (hasil `out/`), atau saat `npm run
   dev` arahkan `NEXT_PUBLIC_UPLOAD_ENDPOINT` sementara ke
   `http://127.0.0.1:8080/api/upload.php` (CORS sudah mengizinkan localhost).
3. Di **Admin → Berita**:
   - Mode Otomatis: isi 5 kolom, pilih foto JPG/PNG/WebP, klik
     **Terbitkan dengan AI (n8n)** → cek foto masuk `public/uploads/`, berita
     muncul di daftar.
   - Mode Manual: isi judul/ringkasan/isi + foto → bila webhook kosong/gagal,
     berita tetap tersimpan langsung ke Supabase.
   - Coba kirim tanpa foto / tanpa kolom wajib / file `.gif` → muncul pesan error
     ramah dan tombol tidak mengirim.
4. Uji langsung webhook dengan curl:
   ```bash
   curl -X POST https://<n8n-anda>/webhook/berita-bumg \
     -H "Content-Type: application/json" \
     -H "X-Webhook-Token: <token>" \
     -d '{"mode":"otomatis","4w1h":{"what":"Pelatihan","who":"Warga","where":"Balai Desa","when":"Sabtu","how":"Praktik"},"image_url":"https://bumgmerduati.id/uploads/contoh.jpg"}'
   ```

### Deploy ke DomaiNesia

1. Isi `.env.production` (dan `.env.local` bila build di mesin ini) dengan URL
   layanan AI produksi. Untuk jalur PHP (disarankan), nilainya
   `https://bumgmerduati.com/api/generate-news.php` dan **tidak perlu** mengubah
   CSP karena same-origin. Lihat `docs/BERITA-AI-PHP.md`.
2. `npm run build`, lalu unggah isi `out/` ke `public_html/` (jangan hapus
   `public_html/uploads/` berisi foto lama). Lihat `docs/UPLOAD-DOMANESIA.md`
   untuk token upload PHP.
3. Bila memakai n8n, pastikan domain frontend diizinkan CORS di webhook n8n, dan
   endpoint upload PHP dapat diakses dari browser admin.
4. **CSP hosting (khusus n8n)**: `public/.htaccess` membatasi `connect-src`.
   Tambahkan domain webhook n8n produksi (mis. `https://n8n.domainanda.id`) ke
   direktif `connect-src` di `Content-Security-Policy`, lalu build/deploy ulang.
   Tanpa itu browser akan memblokir request ke webhook meski URL-nya benar.
   Endpoint PHP `https://bumgmerduati.com/api/generate-news.php` tidak butuh
   perubahan CSP karena sudah tercakup `'self'`.
