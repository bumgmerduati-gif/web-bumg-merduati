<?php
/**
 * Contoh konfigurasi endpoint upload (public_html/api/upload.php).
 *
 * CARA DEPLOY:
 *   1. Salin berkas ini ke LUAR public_html, yaitu:
 *        /home/<user-cpanel>/bumg-upload-config.php
 *      (satu tingkat di atas public_html, JANGAN ditaruh di dalam public_html).
 *   2. Ganti 'token' dengan nilai NEXT_PUBLIC_UPLOAD_TOKEN yang dipakai saat
 *      build frontend (lihat .env.production / .env.local).
 *   3. Pastikan pemilik/izin berkas aman, mis. chmod 600.
 *
 * Alternatif tanpa berkas ini: set environment variable server
 * BUMG_UPLOAD_TOKEN (dan opsional BUMG_SITE_URL / BUMG_UPLOAD_ORIGINS).
 */
return array(
    'token' => 'GANTI_DENGAN_TOKEN_YANG_SAMA_DI_NEXT_PUBLIC_UPLOAD_TOKEN',
    'site_url' => 'https://bumgmerduati.com',
    'allowed_origins' => array(
        'https://bumgmerduati.com',
        'https://www.bumgmerduati.com',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:8080',
        'http://127.0.0.1:8080',
    ),
);
