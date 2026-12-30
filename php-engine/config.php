<?php
declare(strict_types=1);

/**
 * Jyotisham Drik Panchang Engine (Pure PHP 8.1+)
 * Configuration for Hostinger Shared Hosting
 */

return [
    'app_name' => 'Jyotisham Drik Panchang Calculation Engine & REST API',
    'version'  => '3.0.0-php',
    'base_url' => 'https://jyotisham.dgmine.in/engine',
    'consumer' => 'https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang',

    // Multi-site CORS allowlist (set '*' to allow any origin, or list exact origins)
    'allowed_origins' => [
        'https://shrisanatanam.com',
        'https://www.shrisanatanam.com',
        'https://jyotisham.dgmine.in',
        'http://localhost:3000',
        'http://localhost:5173',
    ],

    // File-based JSON cache (auto-created on first request)
    'cache_dir'      => __DIR__ . '/cache',
    'cache_ttl_sec'  => 21600, // 6 hours
    'cache_enabled'  => true,

    // Default location (New Delhi) when query params are omitted
    'default_lat' => 28.6139,
    'default_lon' => 77.2090,
    'default_tz'  => 'Asia/Kolkata',

    // Optional OpenStreetMap Nominatim fallback for unlisted towns (requires PHP cURL)
    'nominatim_enabled' => true,
    'nominatim_timeout' => 4,
    'locations_file'    => __DIR__ . '/src/Data/locations.json',
];
