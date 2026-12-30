<?php
declare(strict_types=1);

/**
 * Jyotisham Drik Panchang REST API Engine (Pure PHP 8.1+)
 * Owned by Deep Group (dgmine.in)
 * Deployed at: https://jyotisham.dgmine.in
 */

return [
    'app_name' => 'Jyotisham Vedic Astrology & Panchang Engine (Deep Group)',
    'owner'    => 'Deep Group (dgmine.in)',
    'version'  => '4.0.0-php',
    'base_url' => 'https://jyotisham.dgmine.in',

    // Multi-site CORS allowlist. Use ['*'] to allow any origin in public mode.
    'allowed_origins' => [
        'https://shrisanatanam.com',
        'https://www.shrisanatanam.com',
        'https://dgmine.in',
        'https://jyotisham.dgmine.in',
        'http://localhost:3000',
        'http://localhost:5173',
    ],
    // When true and an origin is not in allowed_origins, still allow in public mode
    'cors_allow_any_in_public_mode' => true,

    // Multi-tenant API Key Authentication
    // 'public' = open for testing (keys still validated & attributed if sent)
    // 'strict' = require valid X-API-Key header or ?api_key= query param (except /health)
    'auth_mode' => getenv('JYOTISHAM_AUTH_MODE') ?: 'public',

    // Configure real tenant keys via Hostinger environment variables or local config override.
    // Never commit live production secret keys to a public repository.
    'api_keys' => array_filter([
        (getenv('KEY_SHRISANATANAM') ?: '') => [
            'tenant'  => 'shrisanatanam.com',
            'plan'    => 'internal',
            'origins' => ['https://shrisanatanam.com', 'https://www.shrisanatanam.com'],
        ],
        (getenv('KEY_DG_ASTRO') ?: '') => [
            'tenant'  => 'dg-astro (dgmine.in)',
            'plan'    => 'internal',
            'origins' => ['https://dgmine.in', 'https://jyotisham.dgmine.in'],
        ],
    ], static fn(array $v, string $k): bool => $k !== '', ARRAY_FILTER_USE_BOTH),

    // File-based JSON caching in /cache (auto-created)
    'cache_enabled' => true,
    'cache_dir'     => __DIR__ . '/cache',
    'cache_ttl_sec' => 21600, // 6 hours

    // Default location (New Delhi) when query coordinates are omitted
    'default_lat' => 28.6139,
    'default_lon' => 77.2090,
    'default_tz'  => 'Asia/Kolkata',

    // Locations index & optional OpenStreetMap Nominatim cURL fallback
    'locations_file'    => __DIR__ . '/src/Data/locations.json',
    'nominatim_enabled' => true,
    'nominatim_timeout' => 4,
];
