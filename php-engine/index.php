<?php
declare(strict_types=1);

/**
 * Jyotisham Vedic Astrology & Panchang REST API Engine (Pure PHP 8.1+)
 * Owned by Deep Group (dgmine.in)
 * Deployed at: https://jyotisham.dgmine.in
 *
 * Supports:
 *  - Clean URLs via .htaccess (/daily, /panchak, /bhadra, /rahu-week, /locations/search, /health)
 *  - Optional /engine/ prefix (/engine/daily, etc.)
 *  - Query-string fallback (index.php?route=daily&...)
 *  - Guaranteed CORS headers on EVERY response including OPTIONS preflight & errors
 *  - Multi-tenant API keys (X-API-Key, Authorization: Bearer, or ?api_key=)
 *  - Lock-safe JSON file caching in /cache
 */

$config = require __DIR__ . '/config.php';

require_once __DIR__ . '/src/Core/Response.php';
require_once __DIR__ . '/src/Core/Cache.php';
require_once __DIR__ . '/src/Engine/Constants.php';
require_once __DIR__ . '/src/Engine/TimeSystem.php';
require_once __DIR__ . '/src/Engine/Astronomy.php';
require_once __DIR__ . '/src/Engine/Lagna.php';
require_once __DIR__ . '/src/Engine/Muhurat.php';
require_once __DIR__ . '/src/Engine/Special.php';
require_once __DIR__ . '/src/Engine/Locations.php';
require_once __DIR__ . '/src/Engine/Panchang.php';

use Jyotisham\Core\Cache;
use Jyotisham\Core\Response;
use Jyotisham\Engine\Locations;
use Jyotisham\Engine\Panchang;
use Jyotisham\Engine\TimeSystem;

// --- 1. Guaranteed CORS & OPTIONS Preflight (FIRST before any logic) ---
Response::applyCors($config);
Response::handlePreflight($config);

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if (!in_array($method, ['GET', 'POST'], true)) {
    Response::error('Method Not Allowed. Use GET, POST, or OPTIONS.', 405);
}

// Merge GET + POST + JSON body parameters safely so GET and POST clients both work
$params = $_GET;
if ($method === 'POST') {
    $contentType = (string) ($_SERVER['CONTENT_TYPE'] ?? '');
    if (stripos($contentType, 'application/json') !== false) {
        $rawBody = @file_get_contents('php://input');
        if (is_string($rawBody) && trim($rawBody) !== '') {
            $decodedBody = json_decode($rawBody, true);
            if (!is_array($decodedBody)) {
                Response::error('Invalid JSON request body.', 400);
            }
            $params = array_merge($params, $decodedBody);
        }
    } elseif (!empty($_POST)) {
        $params = array_merge($params, $_POST);
    }
}

// --- 2. Dual Route Extraction (?route= fallback OR clean REQUEST_URI) ---
if (isset($params['route']) && trim((string) $params['route']) !== '') {
    $route = (string) $params['route'];
} else {
    $requestPath = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/';
    $route = preg_replace('#^/index\.php#', '', $requestPath) ?? '/';
}
// Strip optional /engine/ prefix so both /daily and /engine/daily work identically
$route = preg_replace('#^/engine(?=/|$)#', '', '/' . ltrim($route, '/')) ?? '/';
$route = '/' . trim($route, '/');

$cache = new Cache(
    (string) ($config['cache_dir'] ?? (__DIR__ . '/cache')),
    (int) ($config['cache_ttl_sec'] ?? 21600),
    !empty($config['cache_enabled'])
);

$locations = new Locations(
    (string) $config['locations_file'],
    !empty($config['nominatim_enabled']),
    (int) ($config['nominatim_timeout'] ?? 4)
);

/**
 * Safe UTF-8 substring helper (works even if mbstring is disabled on host).
 */
function safeTruncate(string $str, int $maxChars): string
{
    $trimmed = trim($str);
    if (function_exists('mb_substr')) {
        return mb_substr($trimmed, 0, $maxChars, 'UTF-8');
    }
    return substr($trimmed, 0, $maxChars);
}

/**
 * Parses and validates coordinates, timezone, and optional location label.
 *
 * @param array<string,mixed> $config
 * @param array<string,mixed> $params
 * @return array{lat:float, lon:float, tz:string, name:string}
 */
function parseCoords(array $config, Locations $locations, array $params): array
{
    $hasLat = isset($params['lat']) && $params['lat'] !== '';
    $hasLon = isset($params['lon']) && $params['lon'] !== '';

    if ($hasLat && !is_numeric($params['lat'])) {
        Response::error('Invalid lat parameter (must be numeric between -90 and 90).', 400);
    }
    if ($hasLon && !is_numeric($params['lon'])) {
        Response::error('Invalid lon parameter (must be numeric between -180 and 180).', 400);
    }

    $lat = $hasLat ? (float) $params['lat'] : (float) $config['default_lat'];
    $lon = $hasLon ? (float) $params['lon'] : (float) $config['default_lon'];

    if (is_nan($lat) || is_infinite($lat) || $lat < -90.0 || $lat > 90.0) {
        Response::error('Invalid lat parameter (must be between -90 and 90).', 400);
    }
    if (is_nan($lon) || is_infinite($lon) || $lon < -180.0 || $lon > 180.0) {
        Response::error('Invalid lon parameter (must be between -180 and 180).', 400);
    }

    $tzRaw = isset($params['tz']) ? trim((string) $params['tz']) : '';
    $tz = $tzRaw !== '' ? $tzRaw : $locations->resolveTimezone($lat, $lon);
    if (!TimeSystem::isValidTimezone($tz)) {
        Response::error("Invalid IANA timezone: {$tz}", 400);
    }

    $name = isset($params['name']) ? safeTruncate((string) $params['name'], 120) : '';
    return ['lat' => $lat, 'lon' => $lon, 'tz' => $tz, 'name' => $name];
}

try {
    // --- 3. Public Health Endpoint ---
    if ($route === '/' || $route === '/health') {
        $nowUtc = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $nowIst = $nowUtc->setTimezone(new DateTimeZone('Asia/Kolkata'));
        Response::json([
            'status'           => 'ok',
            'app'              => $config['app_name'] ?? 'Jyotisham Vedic Astrology & Panchang Engine',
            'owner'            => $config['owner'] ?? 'Deep Group (dgmine.in)',
            'engine'           => 'PHP Drik Ganita',
            'version'          => $config['version'] ?? '4.0.0-php',
            'authMode'         => $config['auth_mode'] ?? 'public',
            'ayanamsha'        => 'Lahiri Chitrapaksha (Dynamic True Equinox of Date)',
            'nodeMethod'       => 'True Lunar Ascending Node (Meeus Ch. 47) + Mean Node',
            'sunriseStandard'  => 'Upper limb + atmospheric refraction (-0.8333°)',
            'phpVersion'       => PHP_VERSION,
            'locationsIndexed' => count($locations->all()),
            'cacheEntries'     => $cache->count(),
            'utcTime'          => $nowUtc->format('c'),
            'istTime'          => $nowIst->format('Y-m-d h:i:s A') . ' IST',
        ]);
    }

    // --- 4. Multi-Tenant API Key Guard (public mode allows anonymous; strict requires key) ---
    $tenant = Response::authenticate($config);
    $tenantMeta = $tenant !== null ? ['tenant' => (string) ($tenant['tenant'] ?? 'unknown')] : [];

    // --- 5. Locations Search (Hindi / English / Nominatim fallback) ---
    if ($route === '/locations/search') {
        $q = trim((string) ($params['q'] ?? ''));
        $limit = isset($params['limit']) ? (int) $params['limit'] : 25;
        $limit = max(1, min(100, $limit));
        $results = $locations->search($q, $limit, true);
        Response::json(array_merge([
            'success' => true,
            'query'   => $q,
            'count'   => count($results),
            'data'    => $results,
        ], $tenantMeta));
    }

    // --- 6. Daily Panchang ---
    if ($route === '/daily') {
        $c = parseCoords($config, $locations, $params);
        $dateRaw = trim((string) ($params['date'] ?? ''));
        $date = $dateRaw !== '' ? $dateRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m-d');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            Response::error('Invalid date format (expected YYYY-MM-DD).', 400);
        }

        $cacheKey = sprintf('daily|%s|%.2f|%.2f|%s|%s', $date, $c['lat'], $c['lon'], $c['tz'], $c['name']);
        $cached = $cache->get($cacheKey);
        if ($cached !== null) {
            Response::json(array_merge(['success' => true, 'cached' => true, 'data' => $cached], $tenantMeta));
        }

        $data = Panchang::daily($date, $c['lat'], $c['lon'], $c['tz'], $c['name']);
        $cache->set($cacheKey, $data);
        Response::json(array_merge(['success' => true, 'cached' => false, 'data' => $data], $tenantMeta));
    }

    // --- 7. Weekly Rahu Kaal (Sunday to Saturday) ---
    if ($route === '/rahu-week') {
        $c = parseCoords($config, $locations, $params);
        $dateRaw = trim((string) ($params['date'] ?? ''));
        $date = $dateRaw !== '' ? $dateRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m-d');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            Response::error('Invalid date format (expected YYYY-MM-DD).', 400);
        }

        $mid = TimeSystem::localMidnightUnix($date, $c['tz']);
        $sunday = TimeSystem::addDays($date, -TimeSystem::localWeekday($mid, $c['tz']));
        $cacheKey = sprintf('rahu-week|%s|%.2f|%.2f|%s', $sunday, $c['lat'], $c['lon'], $c['tz']);
        $cached = $cache->get($cacheKey);
        if ($cached !== null) {
            Response::json(array_merge([
                'success'   => true,
                'cached'    => true,
                'timezone'  => $c['tz'],
                'weekStart' => $sunday,
                'data'      => $cached,
            ], $tenantMeta));
        }

        $data = Panchang::rahuWeek($date, $c['lat'], $c['lon'], $c['tz']);
        $cache->set($cacheKey, $data);
        Response::json(array_merge([
            'success'   => true,
            'cached'    => false,
            'timezone'  => $c['tz'],
            'weekStart' => $sunday,
            'data'      => $data,
        ], $tenantMeta));
    }

    // --- 8. Monthly Panchak ---
    if ($route === '/panchak') {
        $c = parseCoords($config, $locations, $params);
        $monthRaw = trim((string) ($params['month'] ?? ''));
        $month = $monthRaw !== '' ? $monthRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m');
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
            Response::error('Invalid month format (expected YYYY-MM).', 400);
        }

        $cacheKey = sprintf('panchak|%s|%.2f|%.2f|%s', $month, $c['lat'], $c['lon'], $c['tz']);
        $cached = $cache->get($cacheKey);
        if ($cached !== null) {
            Response::json(array_merge([
                'success'  => true,
                'cached'   => true,
                'month'    => $month,
                'timezone' => $c['tz'],
                'count'    => count($cached),
                'data'     => $cached,
            ], $tenantMeta));
        }

        $data = Panchang::panchak($month, $c['lat'], $c['lon'], $c['tz']);
        $cache->set($cacheKey, $data);
        Response::json(array_merge([
            'success'  => true,
            'cached'   => false,
            'month'    => $month,
            'timezone' => $c['tz'],
            'count'    => count($data),
            'data'     => $data,
        ], $tenantMeta));
    }

    // --- 9. Monthly Bhadra (Vishti Karan) ---
    if ($route === '/bhadra') {
        $c = parseCoords($config, $locations, $params);
        $monthRaw = trim((string) ($params['month'] ?? ''));
        $month = $monthRaw !== '' ? $monthRaw : (new DateTimeImmutable('now', new DateTimeZone($c['tz'])))->format('Y-m');
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
            Response::error('Invalid month format (expected YYYY-MM).', 400);
        }

        $cacheKey = sprintf('bhadra|%s|%.2f|%.2f|%s', $month, $c['lat'], $c['lon'], $c['tz']);
        $cached = $cache->get($cacheKey);
        if ($cached !== null) {
            Response::json(array_merge([
                'success'  => true,
                'cached'   => true,
                'month'    => $month,
                'timezone' => $c['tz'],
                'count'    => count($cached),
                'data'     => $cached,
            ], $tenantMeta));
        }

        $data = Panchang::bhadra($month, $c['lat'], $c['lon'], $c['tz']);
        $cache->set($cacheKey, $data);
        Response::json(array_merge([
            'success'  => true,
            'cached'   => false,
            'month'    => $month,
            'timezone' => $c['tz'],
            'count'    => count($data),
            'data'     => $data,
        ], $tenantMeta));
    }

    Response::error('Endpoint not found', 404, [
        'path'     => $route,
        'routes'   => [
            '/health',
            '/locations/search?q=Morena&limit=25',
            '/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata',
            '/rahu-week?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata',
            '/panchak?month=2026-12&lat=26.50&lon=78.00&tz=Asia/Kolkata',
            '/bhadra?month=2026-12&lat=26.50&lon=78.00&tz=Asia/Kolkata',
        ],
        'fallback' => 'index.php?route=daily&date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata',
    ]);
} catch (\InvalidArgumentException $e) {
    Response::error($e->getMessage(), 400);
} catch (\Throwable $e) {
    Response::error($e->getMessage(), 500);
}
