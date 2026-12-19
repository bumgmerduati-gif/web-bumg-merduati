<?php
/**
 * Contoh konfigurasi endpoint AI berita (public_html/api/generate-news.php).
 *
 * CARA DEPLOY:
 *   1. Salin berkas ini ke LUAR public_html, yaitu:
 *        /home/<user-cpanel>/bumg-ai-config.php
 *      (satu tingkat di atas public_html, JANGAN ditaruh di dalam public_html).
 *   2. Ganti 'api_key' dengan API key Gemini dari https://aistudio.google.com/app/apikey.
 *   3. Isi 'token' dengan nilai yang SAMA dengan GitHub Secret
 *      NEXT_PUBLIC_N8N_WEBHOOK_TOKEN (atau samakan dengan NEXT_PUBLIC_N8N_WEBHOOK_TOKEN
 *      di .env.production). Kosongkan '' hanya bila tidak ingin memakai token.
 *   4. Pastikan izin berkas aman, mis. chmod 600.
 *
 * Alternatif tanpa berkas ini: set environment variable server
 * BUMG_AI_API_KEY, BUMG_AI_MODEL, BUMG_AI_TOKEN, BUMG_AI_ORIGINS.
 *
 * JANGAN commit berkas berisi API key asli ke repo publik.
 */
return array(
    'api_key' => 'GANTI_DENGAN_API_KEY_GEMINI',
    'model' => 'gemini-3.5-flash-lite',
    'token' => 'GANTI_DENGAN_TOKEN_YANG_SAMA_DENGAN_NEXT_PUBLIC_N8N_WEBHOOK_TOKEN',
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
