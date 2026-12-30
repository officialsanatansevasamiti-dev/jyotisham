<?php
declare(strict_types=1);

/**
 * Jyotisham Drik Panchang Calculation Engine & REST API (Pure PHP 8.1+)
 * Front Controller mounted at https://jyotisham.dgmine.in/engine
 * Zero Node.js, Zero npm, Zero Composer native extensions required.
 */

$config = require __DIR__ . '/config.php';

require_once __DIR__ . '/src/Engine/Constants.php';
require_once __DIR__ . '/src/Engine/Astronomy.php';
require_once __DIR__ . '/src/Engine/Locations.php';
require_once __DIR__ . '/src/Engine/Panchang.php';

use Jyotisham\Engine\Astronomy;
use Jyotisham\Engine\Locations;
use Jyotisham\Engine\Panchang;

// --- 1. Multi-Site CORS & OPTIONS Preflight ---
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = $config['allowed_origins'] ?? [];
$allowOrigin = '';

if (in_array('*', $allowed, true)) {
    $allowOrigin = '*';
} elseif ($origin !== '') {
    foreach ($allowed as $candidate) {
        if ($origin === $candidate) {
            $allowOrigin = $origin;
            break;
        }
        $host = parse_url($candidate, PHP_URL_HOST);
        if (is_string($host) && str_ends_with((string) parse_url($origin, PHP_URL_HOST), '.' . $host)) {
            $allowOrigin = $origin;
            break;
        }
    }
}

if ($allowOrigin !== '') {
    header("Access-Control-Allow-Origin: {$allowOrigin}");
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Max-Age: 86400');
header('Content-Type: application/json; charset=UTF-8');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method Not Allowed'], JSON_UNESCAPED_UNICODE);
    exit;
}

// --- 2. Helpers: JSON response & File Cache ---
function respond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function cacheGet(array $config, string $key): ?array
{
    if (empty($config['cache_enabled'])) {
        return null;
    }
    $dir = (string) $config['cache_dir'];
    $file = $dir . '/' . sha1($key) . '.json';
    if (!is_file($file)) {
        return null;
    }
    $ttl = (int) ($config['cache_ttl_sec'] ?? 21600);
    if ((time() - (int) filemtime($file)) > $ttl) {
        @unlink($file);
        return null;
    }
    $raw = @file_get_contents($file);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($decoded) ? $decoded : null;
}

function cacheSet(array $config, string $key, array $data): void
{
    if (empty($config['cache_enabled'])) {
        return;
    }
    $dir = (string) $config['cache_dir'];
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    $file = $dir . '/' . sha1($key) . '.json';
    @file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

$locations = new Locations(
    (string) $config['locations_file'],
    (bool) ($config['nominatim_enabled'] ?? true),
    (int) ($config['nominatim_timeout'] ?? 4)
);

function parseCoords(array $config, Locations $locations): array
{
    $lat = isset($_GET['lat']) ? (float) $_GET['lat'] : (float) $config['default_lat'];
    $lon = isset($_GET['lon']) ? (float) $_GET['lon'] : (float) $config['default_lon'];
    if ($lat < -90.0 || $lat > 90.0 || is_nan($lat)) {
        respond(['success' => false, 'error' => 'Invalid lat parameter (must be between -90 and 90)'], 400);
    }
    if ($lon < -180.0 || $lon > 180.0 || is_nan($lon)) {
        respond(['success' => false, 'error' => 'Invalid lon parameter (must be between -180 and 180)'], 400);
    }
    $tzRaw = isset($_GET['tz']) ? trim((string) $_GET['tz']) : '';
    $tz = $tzRaw !== '' ? $tzRaw : $locations->resolveTimezone($lat, $lon);
    if (!Astronomy::isValidTimezone($tz)) {
        respond(['success' => false, 'error' => "Invalid IANA timezone: {$tz}"], 400);
    }
    $name = isset($_GET['name']) ? mb_substr(trim((string) $_GET['name']), 0, 120, 'UTF-8') : '';
    return ['lat' => $lat, 'lon' => $lon, 'tz' => $tz, 'name' => $name];
}

// --- 3. Clean Route Extraction (works whether deployed at /engine or subdomain root) ---
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$route = preg_replace('#^/engine/?#', '/', $requestPath) ?? '/';
$route = '/' . trim($route, '/');

try {
    // Root / Health
    if ($route === '/' || $route === '/health') {
        $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $nowIst = $nowUtc->setTimezone(new DateTimeZone('Asia/Kolkata'));
        respond([
            'status'           => 'ok',
            'engine'           => 'PHP Drik Ganita',
            'version'          => $config['version'],
            'ayanamsha'        => 'Lahiri Chitrapaksha',
            'nodeMethod'       => 'True Lunar Ascending Node (Meeus Ch. 47) + Mean Node',
            'sunriseStandard'  => 'Upper limb + atmospheric refraction (-0.8333°)',
            'phpVersion'       => PHP_VERSION,
            'locationsIndexed' => count($locations->all()),
            'utcTime'          => $nowUtc->format('c'),
            'istTime'          => $nowIst->format('Y-m-d h:i:s A') . ' IST',
        ]);
    }

    // Locations search
    if ($route === '/locations/search') {
        $q = trim((string) ($_GET['q'] ?? ''));
        $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 25;
        $limit = max(1, min(100, $limit));
        $results = $locations->search($q, $limit, true);
        respond([
            'success' => true,
            'query'   => $q,
            'count'   => count($results),
            'data'    => $results,
        ]);
    }

    // Daily Panchang
    if ($route === '/daily') {
        $c = parseCoords($config, $locations);
        $dateRaw = trim((string) ($_GET['date'] ?? ''));
        $date = $dateRaw !== '' ? $dateRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m-d');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            respond(['success' => false, 'error' => 'Invalid date format (expected YYYY-MM-DD)'], 400);
        }

        $cacheKey = sprintf('daily|%s|%.2f|%.2f|%s|%s', $date, $c['lat'], $c['lon'], $c['tz'], $c['name']);
        $cached = cacheGet($config, $cacheKey);
        if ($cached !== null) {
            respond(['success' => true, 'cached' => true, 'data' => $cached]);
        }

        $data = Panchang::daily($date, $c['lat'], $c['lon'], $c['tz'], $c['name']);
        cacheSet($config, $cacheKey, $data);
        respond(['success' => true, 'cached' => false, 'data' => $data]);
    }

    // Weekly Rahu Kaal (Sunday to Saturday)
    if ($route === '/rahu-week') {
        $c = parseCoords($config, $locations);
        $dateRaw = trim((string) ($_GET['date'] ?? ''));
        $date = $dateRaw !== '' ? $dateRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m-d');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            respond(['success' => false, 'error' => 'Invalid date format (expected YYYY-MM-DD)'], 400);
        }

        $mid = Astronomy::getLocalMidnightUnix($date, $c['tz']);
        $sunday = Astronomy::addDaysToDateStr($date, -Astronomy::getLocalWeekday($mid, $c['tz']));
        $cacheKey = sprintf('rahu-week|%s|%.2f|%.2f|%s', $sunday, $c['lat'], $c['lon'], $c['tz']);
        $cached = cacheGet($config, $cacheKey);
        if ($cached !== null) {
            respond(['success' => true, 'cached' => true, 'timezone' => $c['tz'], 'weekStart' => $sunday, 'data' => $cached]);
        }

        $data = Panchang::rahuWeek($date, $c['lat'], $c['lon'], $c['tz']);
        cacheSet($config, $cacheKey, $data);
        respond(['success' => true, 'cached' => false, 'timezone' => $c['tz'], 'weekStart' => $sunday, 'data' => $data]);
    }

    // Monthly Panchak
    if ($route === '/panchak') {
        $c = parseCoords($config, $locations);
        $monthRaw = trim((string) ($_GET['month'] ?? ''));
        $month = $monthRaw !== '' ? $monthRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m');
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
            respond(['success' => false, 'error' => 'Invalid month format (expected YYYY-MM)'], 400);
        }

        $cacheKey = sprintf('panchak|%s|%.2f|%.2f|%s', $month, $c['lat'], $c['lon'], $c['tz']);
        $cached = cacheGet($config, $cacheKey);
        if ($cached !== null) {
            respond(['success' => true, 'cached' => true, 'month' => $month, 'timezone' => $c['tz'], 'count' => count($cached), 'data' => $cached]);
        }

        $data = Panchang::panchak($month, $c['lat'], $c['lon'], $c['tz']);
        cacheSet($config, $cacheKey, $data);
        respond(['success' => true, 'cached' => false, 'month' => $month, 'timezone' => $c['tz'], 'count' => count($data), 'data' => $data]);
    }

    // Monthly Bhadra
    if ($route === '/bhadra') {
        $c = parseCoords($config, $locations);
        $monthRaw = trim((string) ($_GET['month'] ?? ''));
        $month = $monthRaw !== '' ? $monthRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m');
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
            respond(['success' => false, 'error' => 'Invalid month format (expected YYYY-MM)'], 400);
        }

        $cacheKey = sprintf('bhadra|%s|%.2f|%.2f|%s', $month, $c['lat'], $c['lon'], $c['tz']);
        $cached = cacheGet($config, $cacheKey);
        if ($cached !== null) {
            respond(['success' => true, 'cached' => true, 'month' => $month, 'timezone' => $c['tz'], 'count' => count($cached), 'data' => $cached]);
        }

        $data = Panchang::bhadra($month, $c['lat'], $c['lon'], $c['tz']);
        cacheSet($config, $cacheKey, $data);
        respond(['success' => true, 'cached' => false, 'month' => $month, 'timezone' => $c['tz'], 'count' => count($data), 'data' => $data]);
    }

    respond([
        'success' => false,
        'error'   => 'Endpoint not found',
        'path'    => $route,
        'routes'  => [
            '/engine/health',
            '/engine/locations/search?q=Morena&limit=25',
            '/engine/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata',
            '/engine/rahu-week?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata',
            '/engine/panchak?month=2026-12&lat=26.50&lon=78.00&tz=Asia/Kolkata',
            '/engine/bhadra?month=2026-12&lat=26.50&lon=78.00&tz=Asia/Kolkata',
        ],
    ], 404);
} catch (\Throwable $e) {
    respond([
        'success' => false,
        'error'   => $e->getMessage(),
    ], 500);
}
