<?php
declare(strict_types=1);

/**
 * Endpoint upload media (gambar + video) untuk hosting cPanel DomaiNesia.
 *
 * Lokasi deploy : public_html/api/upload.php
 * Folder simpan : public_html/uploads/<nama-file-unik>.<jpg|png|webp|mp4|webm>
 *
 * Konfigurasi token (pilih salah satu):
 *   1) Environment variable server: BUMG_UPLOAD_TOKEN + opsional BUMG_SITE_URL
 *   2) Berkas PHP di LUAR public_html:
 *        /home/<user-cpanel>/bumg-upload-config.php
 *      yang me-return array: ['token' => '...', 'site_url' => 'https://domain']
 *      (path bisa dioverride dengan env BUMG_UPLOAD_CONFIG)
 *
 * Token yang sama harus disematkan di frontend lewat NEXT_PUBLIC_UPLOAD_TOKEN.
 * Catatan: token di frontend bersifat publik (terlihat di bundel JS); ini adalah
 * lapisan penjaga sederhana, bukan autentikasi pengguna penuh.
 */

const BUMG_MAX_IMAGE_BYTES = 2 * 1024 * 1024;   // 2 MB (setelah kompresi klien)
const BUMG_MAX_VIDEO_BYTES = 50 * 1024 * 1024;  // 50 MB per video
const BUMG_MAX_UPLOAD_BYTES = BUMG_MAX_VIDEO_BYTES; // batas kasar sebelum MIME dideteksi

const BUMG_ALLOWED_TYPES = array(
    'image/jpeg' => array('ext' => 'jpg',  'kind' => 'image', 'max' => BUMG_MAX_IMAGE_BYTES, 'prefix' => 'img'),
    'image/png'  => array('ext' => 'png',  'kind' => 'image', 'max' => BUMG_MAX_IMAGE_BYTES, 'prefix' => 'img'),
    'image/webp' => array('ext' => 'webp', 'kind' => 'image', 'max' => BUMG_MAX_IMAGE_BYTES, 'prefix' => 'img'),
    'video/mp4'  => array('ext' => 'mp4',  'kind' => 'video', 'max' => BUMG_MAX_VIDEO_BYTES, 'prefix' => 'vid'),
    'video/webm' => array('ext' => 'webm', 'kind' => 'video', 'max' => BUMG_MAX_VIDEO_BYTES, 'prefix' => 'vid'),
);

const BUMG_DEFAULT_ORIGINS = array(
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
function bumg_respond(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Ambil konfigurasi dari environment atau berkas PHP di luar public_html.
 *
 * @return array{token:string,site_url:string,allowed_origins:array<int,string>}
 */
function bumg_load_config(): array
{
    $config = array(
        'token' => (string) (getenv('BUMG_UPLOAD_TOKEN') ?: ''),
        'site_url' => (string) (getenv('BUMG_SITE_URL') ?: ''),
        'allowed_origins' => array(),
    );

    $envOrigins = (string) (getenv('BUMG_UPLOAD_ORIGINS') ?: '');
    if ($envOrigins !== '') {
        foreach (explode(',', $envOrigins) as $origin) {
            $origin = trim($origin);
            if ($origin !== '') {
                $config['allowed_origins'][] = rtrim($origin, '/');
            }
        }
    }

    $configFile = (string) (getenv('BUMG_UPLOAD_CONFIG') ?: '');
    if ($configFile === '') {
        // default: satu level DI ATAS public_html (aman, tidak bisa diakses web)
        $configFile = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'bumg-upload-config.php';
    }

    if (is_file($configFile)) {
        $loaded = require $configFile;
        if (is_array($loaded)) {
            if ($config['token'] === '' && !empty($loaded['token']) && is_string($loaded['token'])) {
                $config['token'] = trim($loaded['token']);
            }
            if ($config['site_url'] === '' && !empty($loaded['site_url']) && is_string($loaded['site_url'])) {
                $config['site_url'] = trim($loaded['site_url']);
            }
            if (!empty($loaded['allowed_origins']) && is_array($loaded['allowed_origins'])) {
                foreach ($loaded['allowed_origins'] as $origin) {
                    if (is_string($origin) && trim($origin) !== '') {
                        $config['allowed_origins'][] = rtrim(trim($origin), '/');
                    }
                }
            }
        }
    }

    return $config;
}

function bumg_is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443) {
        return true;
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') {
        return true;
    }
    return false;
}

function bumg_current_origin(): string
{
    $host = isset($_SERVER['HTTP_HOST']) ? (string) $_SERVER['HTTP_HOST'] : '';
    if ($host === '' || !preg_match('/^[A-Za-z0-9.\-:\[\]]+$/', $host)) {
        return '';
    }
    return (bumg_is_https() ? 'https://' : 'http://') . $host;
}

$config = bumg_load_config();

// ---------------------------------------------------------------------------
// CORS: hanya origin yang diizinkan (produksi + localhost pengembangan).
// ---------------------------------------------------------------------------
$requestOrigin = isset($_SERVER['HTTP_ORIGIN']) ? rtrim(trim((string) $_SERVER['HTTP_ORIGIN']), '/') : '';
$allowedOrigins = array_values(array_unique(array_merge(
    BUMG_DEFAULT_ORIGINS,
    $config['allowed_origins']
)));
$selfOrigin = bumg_current_origin();
if ($selfOrigin !== '') {
    $allowedOrigins[] = $selfOrigin;
}
$allowedOrigins = array_values(array_unique($allowedOrigins));

$originAllowed = ($requestOrigin === '') || in_array($requestOrigin, $allowedOrigins, true);

if ($requestOrigin !== '' && $originAllowed) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-Upload-Token');
    header('Access-Control-Max-Age: 86400');
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string) $_SERVER['REQUEST_METHOD']) : 'GET';

// Preflight CORS
if ($method === 'OPTIONS') {
    http_response_code($originAllowed ? 204 : 403);
    exit;
}

if (!$originAllowed) {
    bumg_respond(403, array('success' => false, 'error' => 'Origin tidak diizinkan.'));
}

if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    bumg_respond(405, array('success' => false, 'error' => 'Metode tidak diizinkan. Gunakan POST.'));
}

// ---------------------------------------------------------------------------
// Token sederhana via header X-Upload-Token.
// ---------------------------------------------------------------------------
if ($config['token'] === '') {
    bumg_respond(500, array(
        'success' => false,
        'error' => 'Token upload server belum dikonfigurasi (BUMG_UPLOAD_TOKEN / bumg-upload-config.php).',
    ));
}

$providedToken = isset($_SERVER['HTTP_X_UPLOAD_TOKEN']) ? (string) $_SERVER['HTTP_X_UPLOAD_TOKEN'] : '';
if ($providedToken === '' || !hash_equals($config['token'], $providedToken)) {
    bumg_respond(401, array('success' => false, 'error' => 'Token upload tidak valid.'));
}

// ---------------------------------------------------------------------------
// Validasi file upload.
// ---------------------------------------------------------------------------
if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
    // Bila post_max_size terlampaui, PHP mengosongkan $_FILES dan $_POST.
    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > BUMG_MAX_UPLOAD_BYTES) {
        bumg_respond(413, array('success' => false, 'error' => 'Ukuran file melebihi batas server (maksimal 2 MB untuk gambar dan 50 MB untuk video).'));
    }
    bumg_respond(400, array('success' => false, 'error' => 'File tidak ditemukan pada field "file".'));
}

$file = $_FILES['file'];
$uploadError = isset($file['error']) ? (int) $file['error'] : UPLOAD_ERR_NO_FILE;

if ($uploadError !== UPLOAD_ERR_OK) {
    if ($uploadError === UPLOAD_ERR_INI_SIZE || $uploadError === UPLOAD_ERR_FORM_SIZE) {
        bumg_respond(413, array('success' => false, 'error' => 'Ukuran file melebihi batas yang diizinkan server (maksimal 2 MB untuk gambar dan 50 MB untuk video).'));
    }
    if ($uploadError === UPLOAD_ERR_NO_FILE) {
        bumg_respond(400, array('success' => false, 'error' => 'Tidak ada file yang dikirim.'));
    }
    bumg_respond(400, array('success' => false, 'error' => 'Upload gagal (kode ' . $uploadError . ').'));
}

$tmpName = isset($file['tmp_name']) ? (string) $file['tmp_name'] : '';
if ($tmpName === '' || !is_uploaded_file($tmpName)) {
    bumg_respond(400, array('success' => false, 'error' => 'Berkas upload tidak valid.'));
}

$size = @filesize($tmpName);
if ($size === false || $size <= 0) {
    bumg_respond(400, array('success' => false, 'error' => 'Berkas kosong atau tidak dapat dibaca.'));
}
if ($size > BUMG_MAX_UPLOAD_BYTES) {
    bumg_respond(413, array('success' => false, 'error' => 'Ukuran file melebihi batas server (maksimal 2 MB untuk gambar dan 50 MB untuk video).'));
}

// Deteksi MIME dari isi file (jangan percaya header Content-Type dari browser).
$mime = '';
if (class_exists('finfo')) {
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detected = $finfo->file($tmpName);
    if (is_string($detected)) {
        $mime = strtolower($detected);
    }
} elseif (function_exists('mime_content_type')) {
    $detected = mime_content_type($tmpName);
    if (is_string($detected)) {
        $mime = strtolower($detected);
    }
}

if ($mime === '' || !isset(BUMG_ALLOWED_TYPES[$mime])) {
    bumg_respond(415, array(
        'success' => false,
        'error' => 'Tipe file tidak diizinkan. Hanya gambar JPG/PNG/WebP atau video MP4/WebM.',
    ));
}

$typeConfig = BUMG_ALLOWED_TYPES[$mime];
if ($size > $typeConfig['max']) {
    bumg_respond(413, array(
        'success' => false,
        'error' => $typeConfig['kind'] === 'image'
            ? 'Ukuran gambar melebihi batas 2 MB.'
            : 'Ukuran video melebihi batas 50 MB.',
    ));
}

if ($typeConfig['kind'] === 'image') {
    $imageInfo = @getimagesize($tmpName);
    if ($imageInfo === false) {
        bumg_respond(415, array('success' => false, 'error' => 'Isi file bukan gambar yang valid.'));
    }
} else {
    // Pastikan isi benar-benar container video, bukan file lain yang MIME-nya mirip.
    $head = @file_get_contents($tmpName, false, null, 0, 16);
    if (!is_string($head)) {
        bumg_respond(415, array('success' => false, 'error' => 'Berkas video tidak dapat dibaca.'));
    }
    if ($mime === 'video/mp4' && strpos($head, 'ftyp') === false) {
        bumg_respond(415, array('success' => false, 'error' => 'Isi file bukan video MP4 yang valid.'));
    }
    if ($mime === 'video/webm' && strncmp($head, "\x1A\x45\xDF\xA3", 4) !== 0) {
        bumg_respond(415, array('success' => false, 'error' => 'Isi file bukan video WebM yang valid.'));
    }
}

// ---------------------------------------------------------------------------
// Siapkan URL publik + folder uploads/ (public_html/uploads).
// ---------------------------------------------------------------------------
$baseUrl = trim($config['site_url']);
if ($baseUrl === '') {
    $baseUrl = bumg_current_origin();
}
if ($baseUrl === '') {
    bumg_respond(500, array('success' => false, 'error' => 'URL publik situs tidak dapat ditentukan.'));
}
$baseUrl = rtrim($baseUrl, '/');
if (!preg_match('#^https?://#i', $baseUrl)) {
    bumg_respond(500, array('success' => false, 'error' => 'Konfigurasi site_url tidak valid.'));
}

$uploadsDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
if (!is_dir($uploadsDir)) {
    if (!@mkdir($uploadsDir, 0755, true) && !is_dir($uploadsDir)) {
        bumg_respond(500, array('success' => false, 'error' => 'Folder uploads/ tidak dapat dibuat.'));
    }
}

$realUploads = realpath($uploadsDir);
if ($realUploads === false || !is_writable($realUploads)) {
    bumg_respond(500, array(
        'success' => false,
        'error' => 'Folder uploads/ tidak dapat ditulis. Atur izin folder ke 0755/0775.',
    ));
}

// Nama file dibuat sepenuhnya oleh server: tanpa nama asli pengguna,
// tanpa path, hanya karakter aman + ekstensi sesuai MIME terdeteksi.
$extension = $typeConfig['ext'];
try {
    $randomPart = bin2hex(random_bytes(8));
} catch (Exception $e) {
    $randomPart = bin2hex(openssl_random_pseudo_bytes(8));
}
$fileName = $typeConfig['prefix'] . '_' . gmdate('Ymd_His') . '_' . $randomPart . '.' . $extension;
$destination = $realUploads . DIRECTORY_SEPARATOR . $fileName;

if (!@move_uploaded_file($tmpName, $destination)) {
    bumg_respond(500, array('success' => false, 'error' => 'Gagal menyimpan file ke folder uploads/.'));
}
@chmod($destination, 0644);

bumg_respond(200, array(
    'success' => true,
    'url' => $baseUrl . '/uploads/' . rawurlencode($fileName),
    'filename' => $fileName,
    'mime' => $mime,
    'type' => $typeConfig['kind'],
    'size' => $size,
));
