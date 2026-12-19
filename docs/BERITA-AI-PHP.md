# AI Berita Produksi via Endpoint PHP (tanpa n8n publik)

Dokumen ini adalah jalur produksi yang dipakai di `https://bumgmerduati.com`.
Form **Admin → Berita → Form Berita Cepat: 4W+1H + AI** memanggil endpoint PHP
di hosting cPanel, lalu endpoint itu memanggil **Google Gemini**. Hasilnya
dikembalikan ke browser admin dan disimpan ke Supabase memakai sesi/RBAC admin
yang sudah ada.

Alasan: n8n yang berjalan di laptop (`localhost:5678`) **tidak bisa dipanggil
langsung** oleh situs publik. Hosting DomaiNesia juga tidak menjalankan n8n.
Dengan endpoint PHP, fitur AI tetap hidup 24/7 tanpa VPS, tunnel, atau laptop
yang harus menyala.

## Alur

```
Browser admin (login)
  → POST https://bumgmerduati.com/api/generate-news.php
      (header X-Webhook-Token)
  → PHP memanggil Gemini API (API key di server, di luar public_html)
  → PHP mengembalikan { "post": { title, content, image_url, media, credit } }
  → Browser menyimpan berita ke Supabase (insertPost + autoTagPost)
```

Mode **Manual** tidak memanggil AI: endpoint langsung mengembalikan judul/isi
yang ditulis pengurus, sehingga tetap bisa terbit walau kuota AI habis.

## 1. Berkas yang terlibat

| Berkas | Fungsi |
| --- | --- |
| `public/api/generate-news.php` | Endpoint AI produksi (ikut ter-deploy ke `public_html/api/generate-news.php`) |
| `src/lib/newsAutomation.ts` | Menyusun payload + mengirim ke endpoint + membaca respons |
| `src/components/admin/NewsAiForm.tsx` | Form 4W+1H, upload media, simpan ke Supabase |
| `.github/workflows/deploy.yml` | Menulis `.env.production` dari GitHub Secrets lalu deploy |

## 2. Buat API key Gemini

1. Buka <https://aistudio.google.com/app/apikey>.
2. Buat API key baru (project Google Cloud/AI Studio).
3. Simpan key hanya di server. **Jangan** masukkan ke repo, chat, atau
   `NEXT_PUBLIC_*`.

## 3. Buat konfigurasi server (di luar public_html)

Di cPanel **File Manager**, buat berkas:

```
/home/bumgmerd/bumg-ai-config.php
```

Isinya:

```php
<?php
return [
    // API key Gemini (wajib)
    'api_key' => 'GANTI_DENGAN_API_KEY_GEMINI',

    // Model Gemini (opsional; default gemini-3.5-flash-lite)
    'model' => 'gemini-3.5-flash-lite',

    // Token sederhana (disarankan). Samakan dengan GitHub Secret
    // NEXT_PUBLIC_N8N_WEBHOOK_TOKEN. Kosongkan hanya bila tidak ingin token.
    'token' => 'GANTI_DENGAN_TOKEN_YANG_SAMA',

    // Opsional
    'site_url' => 'https://bumgmerduati.com',
    'allowed_origins' => [
        'https://bumgmerduati.com',
        'https://www.bumgmerduati.com',
    ],
];
```

Contoh berkas siap salin tersedia di repo:
`deploy/domanesia/bumg-ai-config.example.php`. Salin menjadi
`/home/bumgmerd/bumg-ai-config.php`, lalu isi `api_key` dan `token`.

Lalu atur permission berkas menjadi `600` (klik kanan → **Change Permissions**),
agar tidak bisa dibaca pengguna lain di server.

> Path konfigurasi bisa diganti lewat environment variable
> `BUMG_AI_CONFIG`. Endpoint juga menerima `BUMG_AI_API_KEY`, `BUMG_AI_MODEL`,
> `BUMG_AI_TOKEN`, dan `BUMG_AI_ORIGINS` bila hosting mendukung environment
> variable.

## 4. Atur GitHub Secrets

Buka repo GitHub → **Settings → Secrets and variables → Actions**:

| Secret | Nilai |
| --- | --- |
| `NEXT_PUBLIC_N8N_WEBHOOK_URL` | `https://bumgmerduati.com/api/generate-news.php` (opsional: workflow sudah memakai nilai ini secara default bila secret kosong/tidak ada) |
| `NEXT_PUBLIC_N8N_WEBHOOK_TOKEN` | Sama dengan `token` di `bumg-ai-config.php`. Bila secret kosong, kosongkan juga `token` di config server. |

Nama variabel masih memakai `N8N` demi kompatibilitas kode lama; isinya sekarang
URL endpoint PHP. Kosongkan secret `NEXT_PUBLIC_N8N_WEBHOOK_URL` bila ragu — saat
build, workflow otomatis memakai `https://bumgmerduati.com/api/generate-news.php`.

Setelah secret diubah, jalankan ulang workflow **Deploy to Domainesia**
(GitHub → Actions → Deploy to Domainesia → **Run workflow**), atau push commit
baru. Nilai `NEXT_PUBLIC_*` tertanam saat build, jadi harus build ulang.

## 5. Tidak perlu ubah CSP

Endpoint berada di origin yang sama (`https://bumgmerduati.com`), sehingga
`connect-src 'self'` di `public/.htaccess` sudah mengizinkan. Tidak ada origin
n8n yang perlu ditambahkan.

## 6. Uji endpoint

### Uji manual (tanpa AI)

```bash
curl -i -X POST https://bumgmerduati.com/api/generate-news.php \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Token: <token>" \
  -d '{
    "mode": "manual",
    "manual": {
      "title": "Uji Endpoint",
      "summary": "Ringkasan",
      "content": "Isi berita uji."
    },
    "image_url": "https://bumgmerduati.com/uploads/contoh.jpg",
    "media": [{"type":"image","url":"https://bumgmerduati.com/uploads/contoh.jpg"}]
  }'
```

Respons yang diharapkan: HTTP 200 dengan
`{"post":{"title":"Uji Endpoint","content":"...","image_url":"...","media":[...]}}`.

### Uji mode otomatis (AI)

Ganti `mode` menjadi `otomatis` dan isi `4w1h`:

```bash
curl -i -X POST https://bumgmerduati.com/api/generate-news.php \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Token: <token>" \
  -d '{
    "mode": "otomatis",
    "4w1h": {
      "what": "Pelatihan pengelolaan sampah organik",
      "who": "Pengurus BUMG dan warga",
      "where": "Balai Gampong Merduati",
      "when": "Sabtu, 20 Desember 2026",
      "how": "Sambutan, praktik pembuatan kompos, diskusi"
    }
  }'
```

### Uji dari admin

1. Login ke `https://bumgmerduati.com/login`.
2. Buka **Admin → Berita**.
3. Pilih **Mode Otomatis**, isi 4W+1H, pilih media, klik
   **Terbitkan dengan AI**.
4. Berita harus muncul di daftar dan halaman publik.

## 7. Troubleshooting

| Gejala | Penyebab / solusi |
| --- | --- |
| HTTP 401 `Token AI tidak valid` | `token` di `bumg-ai-config.php` tidak sama dengan GitHub Secret `NEXT_PUBLIC_N8N_WEBHOOK_TOKEN`, atau build belum ulang setelah secret diubah. |
| HTTP 500 `API key Gemini belum dikonfigurasi` | `bumg-ai-config.php` belum ada / path salah / `api_key` kosong. Pastikan lokasinya `/home/bumgmerd/bumg-ai-config.php`. |
| HTTP 502 `Gemini menolak permintaan` | API key salah, kuota habis, model tidak tersedia, atau tagihan Google AI Studio bermasalah. Cek pesan detail di respons. Bila model sudah dipensiunkan Google, endpoint otomatis mencoba ulang dengan `gemini-3.5-flash-lite`; perbarui juga `'model'` di `bumg-ai-config.php`. |
| HTTP 504 waktu tunggu habis | Gemini lambat/terputus. Coba lagi atau pakai Mode Manual. |
| HTTP 404 | `public/api/generate-news.php` belum ter-deploy. Cek `https://bumgmerduati.com/api/generate-news.php` (GET harus 405, bukan 404). |
| Mode Otomatis bilang URL layanan AI kosong | Secret `NEXT_PUBLIC_N8N_WEBHOOK_URL` belum diisi atau workflow belum dijalankan ulang. |
| Berita terbit tetapi tanpa gaya/paragraf | AI mengembalikan teks polos; frontend mengubahnya menjadi paragraf. Bila perlu, minta AI mengembalikan HTML `<p>`. |

## 8. Catatan keamanan

- API key Gemini **hanya** di `bumg-ai-config.php` di server. Jangan pernah
  menaruhnya di `.env` frontend, repo, atau chat.
- `NEXT_PUBLIC_N8N_WEBHOOK_TOKEN` terlihat di bundel JS. Token ini hanya penjaga
  sederhana terhadap penyalahgunaan acak, bukan autentikasi admin. Autentikasi
  admin tetap login/RBAC + RLS Supabase.
- Pantau pemakaian kuota Gemini di Google AI Studio. Bila endpoint disalahgunakan,
  ganti token + API key, lalu deploy ulang.
- Berkas konfigurasi server tidak ikut terhapus saat deploy karena berada di
  luar `public_html`.

## 9. n8n tetap bisa dipakai untuk eksperimen

Workflow n8n yang sudah diperbaiki ada di
`/home/imunandar/Downloads/Upload Berita Otomatis - siap pakai.json` (di mesin
pengembang). Untuk produksi, endpoint PHP di atas lebih sederhana. Bila nanti
n8n dipindahkan ke VPS/n8n Cloud dengan HTTPS publik, arahkan
`NEXT_PUBLIC_N8N_WEBHOOK_URL` ke Production URL n8n dan tambahkan origin n8n ke
`connect-src` di `public/.htaccess`.
