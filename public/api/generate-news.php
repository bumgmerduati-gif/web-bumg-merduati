<?php
declare(strict_types=1);

/**
 * Endpoint AI berita (Google Gemini) untuk form 4W+1H di admin BUMG Merduati.
 *
 * Lokasi deploy : public_html/api/generate-news.php
 * Dipanggil oleh : form admin (Mode Otomatis) lewat NEXT_PUBLIC_N8N_WEBHOOK_URL
 *                  yang diarahkan ke https://bumgmerduati.com/api/generate-news.php
 *
 * Endpoint ini menggantikan webhook n8n untuk produksi, sehingga situs live
 * tidak bergantung pada n8n yang berjalan di laptop. API key AI disimpan di
 * server (di luar public_html), bukan di bundel JavaScript.
 *
 * Konfigurasi (pilih salah satu):
 *   1) Environment variable server:
 *        BUMG_AI_API_KEY, BUMG_AI_MODEL (opsional), BUMG_AI_TOKEN (opsional),
 *        BUMG_AI_SITE_URL (opsional), BUMG_AI_ORIGINS (opsional, pisah koma)
 *   2) Berkas PHP di LUAR public_html:
 *        /home/<user-cpanel>/bumg-ai-config.php
 *      yang me-return array:
 *        [
 *          'api_key' => '...',
 *          'model' => 'gemini-3.5-flash-lite',
 *          'token' => '...', // samakan dengan NEXT_PUBLIC_N8N_WEBHOOK_TOKEN
 *          'site_url' => 'https://bumgmerduati.com',
 *          'allowed_origins' => ['https://bumgmerduati.com'],
 *        ]
 *      Path bisa dioverride dengan env BUMG_AI_CONFIG.
 *
 * Respons sukses: { "post": { "title", "content", "image_url", "media", "credit" } }
 * Respons gagal  : { "error": "pesan" } dengan HTTP status yang sesuai.
 */

const BUMG_AI_MAX_BODY_BYTES = 1048576; // 1 MB
const BUMG_AI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const BUMG_AI_DEFAULT_ORIGINS = array(
    'https://bumgmerduati.com',
    'https://www.bumgmerduati.com',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:8080',
    'http://127.0.0.1:8080',
);

/**
 * Kirim respons JSON lalu hentikan eksekusi.
 *
 * @param array<string,mixed> $payload
 */
function bumg_ai_respond(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function bumg_ai_is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    return isset($_SERVER['HTTP_X_FORWARDED_PROTO'])
        && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https';
}

function bumg_ai_current_origin(): string
{
    $host = isset($_SERVER['HTTP_HOST']) ? (string) $_SERVER['HTTP_HOST'] : '';
    if ($host === '' || !preg_match('/^[A-Za-z0-9.\-:\[\]]+$/', $host)) {
        return '';
    }
    return (bumg_ai_is_https() ? 'https://' : 'http://') . $host;
}

/**
 * @return array{api_key:string,model:string,token:string,site_url:string,allowed_origins:array<int,string>}
 */
function bumg_ai_load_config(): array
{
    $config = array(
        'api_key' => trim((string) (getenv('BUMG_AI_API_KEY') ?: '')),
        'model' => trim((string) (getenv('BUMG_AI_MODEL') ?: '')),
        'token' => trim((string) (getenv('BUMG_AI_TOKEN') ?: '')),
        'site_url' => trim((string) (getenv('BUMG_AI_SITE_URL') ?: '')),
        'allowed_origins' => array(),
    );

    $envOrigins = (string) (getenv('BUMG_AI_ORIGINS') ?: '');
    if ($envOrigins !== '') {
        foreach (explode(',', $envOrigins) as $origin) {
            $origin = trim($origin);
            if ($origin !== '') {
                $config['allowed_origins'][] = rtrim($origin, '/');
            }
        }
    }

    $configFile = (string) (getenv('BUMG_AI_CONFIG') ?: '');
    if ($configFile === '') {
        // public_html/api/generate-news.php -> /home/<user>/bumg-ai-config.php
        $configFile = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'bumg-ai-config.php';
    }

    if (is_file($configFile)) {
        $loaded = require $configFile;
        if (is_array($loaded)) {
            if ($config['api_key'] === '' && !empty($loaded['api_key']) && is_string($loaded['api_key'])) {
                $config['api_key'] = trim($loaded['api_key']);
            }
            if ($config['model'] === '' && !empty($loaded['model']) && is_string($loaded['model'])) {
                $config['model'] = trim($loaded['model']);
            }
            if ($config['token'] === '' && !empty($loaded['token']) && is_string($loaded['token'])) {
                $config['token'] = trim($loaded['token']);
            }
            if ($config['site_url'] === '' && !empty($loaded['site_url']) && is_string($loaded['site_url'])) {
                $config['site_url'] = trim($loaded['site_url']);
            }
            if (!empty($loaded['allowed_origins'])) {
                $origins = $loaded['allowed_origins'];
                if (is_string($origins)) {
                    $origins = explode(',', $origins);
                }
                if (is_array($origins)) {
                    foreach ($origins as $origin) {
                        if (is_string($origin) && trim($origin) !== '') {
                            $config['allowed_origins'][] = rtrim(trim($origin), '/');
                        }
                    }
                }
            }
        }
    }

    if ($config['model'] === '') {
        $config['model'] = BUMG_AI_DEFAULT_MODEL;
    }

    return $config;
}

/**
 * @param array<string,mixed> $data
 */
function bumg_ai_pick_string(array $data, string $key): string
{
    return isset($data[$key]) && is_string($data[$key]) ? trim($data[$key]) : '';
}

/**
 * @param mixed $value
 * @return array<int,array{type:string,url:string}>
 */
function bumg_ai_normalize_media($value): array
{
    if (!is_array($value)) {
        return array();
    }

    $media = array();
    foreach ($value as $item) {
        if (!is_array($item)) {
            continue;
        }
        $url = isset($item['url']) && is_string($item['url']) ? trim($item['url']) : '';
        if ($url === '' || !bumg_ai_is_absolute_http_url($url)) {
            continue;
        }
        $type = (isset($item['type']) && $item['type'] === 'video') ? 'video' : 'image';
        $media[] = array('type' => $type, 'url' => $url);
    }

    return $media;
}

function bumg_ai_is_absolute_http_url(string $url): bool
{
    if (!filter_var($url, FILTER_VALIDATE_URL)) {
        return false;
    }
    $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
    return $scheme === 'http' || $scheme === 'https';
}

/**
 * @param array<int,array{type:string,url:string}> $media
 */
function bumg_ai_primary_image(array $media, string $imageUrl): string
{
    if ($imageUrl !== '' && bumg_ai_is_absolute_http_url($imageUrl)) {
        return $imageUrl;
    }
    foreach ($media as $item) {
        if ($item['type'] === 'image') {
            return $item['url'];
        }
    }
    return '';
}

/**
 * @param array<string,mixed> $body
 */
function bumg_ai_build_prompt(array $body): string
{
    $four = isset($body['4w1h']) && is_array($body['4w1h']) ? $body['4w1h'] : array();
    $what = bumg_ai_pick_string($four, 'what');
    $who = bumg_ai_pick_string($four, 'who');
    $where = bumg_ai_pick_string($four, 'where');
    $when = bumg_ai_pick_string($four, 'when');
    $how = bumg_ai_pick_string($four, 'how');

    return "Anda adalah editor berita resmi BUMG Taman Siswa Merduati, Gampong Merduati, Kec. Kutaraja, Banda Aceh, Aceh.\n"
        . "Tulis satu artikel berita dalam Bahasa Indonesia yang faktual, hangat, dan mudah dibaca.\n\n"
        . "Data kegiatan (4W+1H):\n"
        . "- What (apa kegiatannya): {$what}\n"
        . "- Who (siapa yang terlibat): {$who}\n"
        . "- Where (di mana lokasinya): {$where}\n"
        . "- When (kapan waktunya): {$when}\n"
        . "- How (bagaimana jalannya kegiatan): {$how}\n\n"
        . "Aturan:\n"
        . "1. Gunakan HANYA fakta dari data di atas. Jangan mengarang angka, nama, kutipan, atau kejadian lain.\n"
        . "2. Judul menarik, spesifik, maksimal 120 karakter, tanpa tanda kutip pembungkus.\n"
        . "3. Isi berita 3-6 paragraf HTML yang valid (gunakan <p>, boleh <h2> dan <ul>). Jangan sertakan <script>, <style>, markdown, atau kode fence.\n"
        . "4. Paragraf pertama memuat inti kegiatan (apa, siapa, di mana, kapan).\n"
        . "5. Akhiri dengan harapan atau dampak kegiatan bagi warga, tanpa menambahkan fakta baru.\n"
        . "6. Buat caption singkat untuk Instagram dan Facebook (masing-masing maksimal 280 karakter).\n\n"
        . "Kembalikan HANYA JSON valid dengan bentuk berikut:\n"
        . "{\"title\":\"...\",\"content\":\"<p>...</p>\",\"caption_ig\":\"...\",\"caption_fb\":\"...\"}";
}

/**
 * @param array<string,mixed> $four
 */
function bumg_ai_fallback_content(array $four): string
{
    $labels = array(
        'what' => 'Kegiatan',
        'who' => 'Peserta',
        'where' => 'Lokasi',
        'when' => 'Waktu',
        'how' => 'Jalannya kegiatan',
    );
    $parts = array();
    foreach ($labels as $key => $label) {
        $value = bumg_ai_pick_string($four, $key);
        if ($value !== '') {
            $parts[] = '<p><strong>' . $label . ':</strong> '
                . htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</p>';
        }
    }
    return implode("\n", $parts);
}

/**
 * @return array{ok:bool,text:string,error:string,status:int}
 */
function bumg_ai_call_gemini(string $apiKey, string $model, string $prompt): array
{
    if (!function_exists('curl_init')) {
        return array('ok' => false, 'text' => '', 'error' => 'Ekstensi cURL PHP tidak tersedia di server.', 'status' => 500);
    }

    $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
        . rawurlencode($model) . ':generateContent';

    $payload = array(
        'contents' => array(
            array(
                'role' => 'user',
                'parts' => array(array('text' => $prompt)),
            ),
        ),
        'generationConfig' => array(
            'temperature' => 0.6,
            'maxOutputTokens' => 4096,
            'responseMimeType' => 'application/json',
        ),
    );

    $body = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($body === false) {
        return array('ok' => false, 'text' => '', 'error' => 'Gagal menyusun permintaan ke Gemini.', 'status' => 500);
    }

    $ch = curl_init($url);
    curl_setopt_array($ch, array(
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => array(
            'Content-Type: application/json',
            'x-goog-api-key: ' . $apiKey,
        ),
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_CONNECTTIMEOUT => 15,
        CURLOPT_TIMEOUT => 90,
    ));

    $response = curl_exec($ch);
    $errno = curl_errno($ch);
    $error = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);

    if ($response === false || $errno !== 0) {
        $message = $errno === 28
            ? 'Waktu tunggu Gemini habis. Coba lagi atau gunakan Mode Manual.'
            : 'Tidak dapat menghubungi Gemini: ' . ($error !== '' ? $error : 'kesalahan jaringan');
        return array('ok' => false, 'text' => '', 'error' => $message, 'status' => $errno === 28 ? 504 : 502);
    }

    $decoded = json_decode((string) $response, true);
    if (!is_array($decoded)) {
        return array('ok' => false, 'text' => '', 'error' => 'Respons Gemini tidak valid.', 'status' => 502);
    }

    if ($status < 200 || $status >= 300) {
        $message = 'Gemini menolak permintaan';
        if (isset($decoded['error']['message']) && is_string($decoded['error']['message'])) {
            $message .= ': ' . $decoded['error']['message'];
        }
        return array('ok' => false, 'text' => '', 'error' => $message, 'status' => 502);
    }

    $text = '';
    if (isset($decoded['candidates']) && is_array($decoded['candidates'])) {
        foreach ($decoded['candidates'] as $candidate) {
            if (!is_array($candidate) || !isset($candidate['content']['parts']) || !is_array($candidate['content']['parts'])) {
                continue;
            }
            foreach ($candidate['content']['parts'] as $part) {
                if (is_array($part) && isset($part['text']) && is_string($part['text'])) {
                    $text .= $part['text'];
                }
            }
        }
    }

    if (trim($text) === '') {
        $reason = '';
        if (isset($decoded['promptFeedback']['blockReason']) && is_string($decoded['promptFeedback']['blockReason'])) {
            $reason = ' (alasan: ' . $decoded['promptFeedback']['blockReason'] . ')';
        }
        return array('ok' => false, 'text' => '', 'error' => 'Gemini tidak mengembalikan teks' . $reason . '.', 'status' => 502);
    }

    return array('ok' => true, 'text' => $text, 'error' => '', 'status' => 200);
}

function bumg_ai_is_model_unavailable(string $error): bool
{
    $lower = strtolower($error);
    foreach (array('no longer available', 'not found', 'is not supported', 'does not exist') as $needle) {
        if (strpos($lower, $needle) !== false) {
            return true;
        }
    }
    return false;
}

/**
 * @return array<string,mixed>|null
 */
function bumg_ai_parse_json(string $text): ?array
{
    $clean = trim($text);
    $clean = preg_replace('/^```(?:json)?\s*/i', '', $clean) ?? $clean;
    $clean = preg_replace('/\s*```$/', '', $clean) ?? $clean;
    $clean = trim($clean);

    $decoded = json_decode($clean, true);
    if (is_array($decoded)) {
        return $decoded;
    }

    $start = strpos($clean, '{');
    $end = strrpos($clean, '}');
    if ($start !== false && $end !== false && $end > $start) {
        $decoded = json_decode(substr($clean, $start, $end - $start + 1), true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }

    return null;
}

// ---------------------------------------------------------------------------
// CORS + metode
// ---------------------------------------------------------------------------
$config = bumg_ai_load_config();

$requestOrigin = isset($_SERVER['HTTP_ORIGIN']) ? rtrim(trim((string) $_SERVER['HTTP_ORIGIN']), '/') : '';
$allowedOrigins = array_values(array_unique(array_merge(
    BUMG_AI_DEFAULT_ORIGINS,
    $config['allowed_origins']
)));
$selfOrigin = bumg_ai_current_origin();
if ($selfOrigin !== '') {
    $allowedOrigins[] = $selfOrigin;
}
$allowedOrigins = array_values(array_unique($allowedOrigins));

$originAllowed = ($requestOrigin === '') || in_array($requestOrigin, $allowedOrigins, true);

if ($requestOrigin !== '' && $originAllowed) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-Webhook-Token, X-AI-Token');
    header('Access-Control-Max-Age: 86400');
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string) $_SERVER['REQUEST_METHOD']) : 'GET';

if ($method === 'OPTIONS') {
    http_response_code($originAllowed ? 204 : 403);
    exit;
}

if (!$originAllowed) {
    bumg_ai_respond(403, array('error' => 'Origin tidak diizinkan.'));
}

if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    bumg_ai_respond(405, array('error' => 'Metode tidak diizinkan. Gunakan POST.'));
}

// ---------------------------------------------------------------------------
// Token sederhana (opsional, tetapi sangat disarankan).
// ---------------------------------------------------------------------------
if ($config['token'] !== '') {
    $providedToken = isset($_SERVER['HTTP_X_WEBHOOK_TOKEN'])
        ? (string) $_SERVER['HTTP_X_WEBHOOK_TOKEN']
        : (isset($_SERVER['HTTP_X_AI_TOKEN']) ? (string) $_SERVER['HTTP_X_AI_TOKEN'] : '');
    if ($providedToken === '' || !hash_equals($config['token'], $providedToken)) {
        bumg_ai_respond(401, array('error' => 'Token AI tidak valid.'));
    }
}

// ---------------------------------------------------------------------------
// Baca + validasi payload
// ---------------------------------------------------------------------------
$rawBody = file_get_contents('php://input');
if (!is_string($rawBody) || trim($rawBody) === '') {
    bumg_ai_respond(400, array('error' => 'Body JSON kosong.'));
}
if (strlen($rawBody) > BUMG_AI_MAX_BODY_BYTES) {
    bumg_ai_respond(413, array('error' => 'Payload terlalu besar (maksimal 1 MB).'));
}

$body = json_decode($rawBody, true);
if (!is_array($body)) {
    bumg_ai_respond(400, array('error' => 'Body harus berupa JSON yang valid.'));
}

$mode = bumg_ai_pick_string($body, 'mode');
if ($mode !== 'otomatis' && $mode !== 'manual') {
    bumg_ai_respond(400, array('error' => 'Field "mode" harus "otomatis" atau "manual".'));
}

$media = bumg_ai_normalize_media($body['media'] ?? null);
$imageUrl = bumg_ai_primary_image($media, bumg_ai_pick_string($body, 'image_url'));

// ---------------------------------------------------------------------------
// Mode Manual: tidak memanggil AI, konten pengurus dipakai langsung.
// ---------------------------------------------------------------------------
if ($mode === 'manual') {
    $manual = isset($body['manual']) && is_array($body['manual']) ? $body['manual'] : array();
    $title = bumg_ai_pick_string($manual, 'title');
    $summary = bumg_ai_pick_string($manual, 'summary');
    $content = bumg_ai_pick_string($manual, 'content');

    if ($title === '') {
        bumg_ai_respond(400, array('error' => 'Judul berita wajib diisi pada mode manual.'));
    }
    if ($content === '') {
        bumg_ai_respond(400, array('error' => 'Isi berita wajib diisi pada mode manual.'));
    }

    $html = '';
    if ($summary !== '') {
        $html .= '<p><strong>' . htmlspecialchars($summary, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</strong></p>';
    }
    $html .= '<p>' . nl2br(htmlspecialchars($content, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')) . '</p>';

    bumg_ai_respond(200, array(
        'post' => array(
            'title' => $title,
            'content' => $html,
            'image_url' => $imageUrl,
            'media' => $media,
            'credit' => null,
        ),
    ));
}

// ---------------------------------------------------------------------------
// Mode Otomatis: panggil Gemini.
// ---------------------------------------------------------------------------
$four = isset($body['4w1h']) && is_array($body['4w1h']) ? $body['4w1h'] : array();
$required = array(
    'what' => 'What (apa kegiatannya)',
    'who' => 'Who (siapa yang terlibat)',
    'where' => 'Where (di mana lokasinya)',
    'when' => 'When (kapan waktunya)',
    'how' => 'How (bagaimana jalannya kegiatan)',
);
$missing = array();
foreach ($required as $key => $label) {
    if (bumg_ai_pick_string($four, $key) === '') {
        $missing[] = $label;
    }
}
if (!empty($missing)) {
    bumg_ai_respond(400, array('error' => 'Kolom wajib belum lengkap: ' . implode(', ', $missing) . '.'));
}

if ($config['api_key'] === '') {
    bumg_ai_respond(500, array(
        'error' => 'API key Gemini belum dikonfigurasi di server (BUMG_AI_API_KEY / bumg-ai-config.php).',
    ));
}

// Gemini biasanya merespons < 20 detik, tetapi beri ruang agar tidak terpotong
// oleh batas eksekusi PHP bawaan shared hosting.
@set_time_limit(120);

$prompt = bumg_ai_build_prompt($body);
$result = bumg_ai_call_gemini($config['api_key'], $config['model'], $prompt);

// Model lama (mis. gemini-2.5-flash) bisa sudah dipensiunkan Google. Coba
// sekali lagi dengan model default terbaru agar situs tidak perlu diedit manual.
if (
    !$result['ok']
    && $config['model'] !== BUMG_AI_DEFAULT_MODEL
    && bumg_ai_is_model_unavailable($result['error'])
) {
    $result = bumg_ai_call_gemini($config['api_key'], BUMG_AI_DEFAULT_MODEL, $prompt);
}

if (!$result['ok']) {
    bumg_ai_respond($result['status'], array('error' => $result['error']));
}

$generated = bumg_ai_parse_json($result['text']);
if ($generated === null) {
    // AI kadang mengembalikan format yang tidak bisa diparse. Jangan gagalkan
    // seluruh proses: susun berita dasar dari 4W+1H agar tetap bisa terbit.
    $title = bumg_ai_pick_string($four, 'what');
    $content = bumg_ai_fallback_content($four);
    bumg_ai_respond(200, array(
        'post' => array(
            'title' => $title !== '' ? $title : 'Berita Kegiatan BUMG Merduati',
            'content' => $content,
            'image_url' => $imageUrl,
            'media' => $media,
            'credit' => 'BUMG Taman Siswa Merduati',
        ),
    ));
}

$title = '';
foreach (array('title', 'judul_web', 'judul') as $key) {
    $candidate = bumg_ai_pick_string($generated, $key);
    if ($candidate !== '') {
        $title = $candidate;
        break;
    }
}
if ($title === '') {
    $title = bumg_ai_pick_string($four, 'what');
}
if ($title === '') {
    $title = 'Berita Kegiatan BUMG Merduati';
}

$content = '';
foreach (array('content', 'isi_web_html', 'isi') as $key) {
    $candidate = bumg_ai_pick_string($generated, $key);
    if ($candidate !== '') {
        $content = $candidate;
        break;
    }
}
if ($content === '') {
    $content = bumg_ai_fallback_content($four);
}

bumg_ai_respond(200, array(
    'post' => array(
        'title' => $title,
        'content' => $content,
        'image_url' => $imageUrl,
        'media' => $media,
        'credit' => 'BUMG Taman Siswa Merduati',
    ),
));
