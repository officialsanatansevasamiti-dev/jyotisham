<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

/**
 * Worldwide Locations & Timezone Engine (Pure PHP 8.1+)
 * Supports Hindi (Devanagari) & English fuzzy search across bundled `locations.json`
 * plus optional OpenStreetMap Nominatim cURL fallback.
 */
final class Locations
{
    /** @var list<array<string,mixed>>|null */
    private ?array $items = null;

    public function __construct(
        private string $locationsFile,
        private bool $nominatimEnabled = true,
        private int $nominatimTimeout = 4
    ) {
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function all(): array
    {
        if ($this->items !== null) {
            return $this->items;
        }
        if (!is_file($this->locationsFile)) {
            $this->items = [];
            return $this->items;
        }
        $raw = file_get_contents($this->locationsFile);
        $decoded = $raw !== false ? json_decode($raw, true) : null;
        $this->items = is_array($decoded) ? array_values($decoded) : [];
        return $this->items;
    }

    private function lower(string $str): string
    {
        return function_exists('mb_strtolower') ? mb_strtolower($str, 'UTF-8') : strtolower($str);
    }

    private function contains(string $haystack, string $needle): bool
    {
        return $needle !== '' && (function_exists('mb_strpos') ? mb_strpos($haystack, $needle, 0, 'UTF-8') !== false : strpos($haystack, $needle) !== false);
    }

    private function startsWith(string $haystack, string $needle): bool
    {
        return $needle !== '' && str_starts_with($haystack, $needle);
    }

    /**
     * @param array<string,mixed> $item
     */
    private function score(array $item, string $q): int
    {
        $en = $this->lower((string) ($item['nameEn'] ?? ''));
        $hi = $this->lower((string) ($item['nameHi'] ?? ''));
        $aliases = array_map(fn($a) => $this->lower((string) $a), (array) ($item['aliases'] ?? []));

        if ($en === $q || $hi === $q || in_array($q, $aliases, true)) {
            return 100;
        }
        if ($this->startsWith($en, $q) || $this->startsWith($hi, $q)) {
            return 85;
        }
        foreach ($aliases as $a) {
            if ($this->startsWith($a, $q)) {
                return 85;
            }
        }
        if ($this->contains($en, $q) || $this->contains($hi, $q)) {
            return 70;
        }
        foreach ($aliases as $a) {
            if ($this->contains($a, $q)) {
                return 70;
            }
        }
        $stateEn = $this->lower((string) ($item['stateEn'] ?? ''));
        $stateHi = $this->lower((string) ($item['stateHi'] ?? ''));
        if ($this->contains($stateEn, $q) || $this->contains($stateHi, $q)) {
            return 40;
        }
        $countryEn = $this->lower((string) ($item['countryEn'] ?? ''));
        $countryHi = $this->lower((string) ($item['countryHi'] ?? ''));
        if ($this->contains($countryEn, $q) || $this->contains($countryHi, $q)) {
            return 25;
        }
        return 0;
    }

    /**
     * @param array<string,mixed> $item
     * @return array<string,mixed>
     */
    private function formatItem(array $item): array
    {
        return [
            'nameHi'    => (string) ($item['nameHi'] ?? $item['nameEn'] ?? ''),
            'nameEn'    => (string) ($item['nameEn'] ?? ''),
            'stateHi'   => (string) ($item['stateHi'] ?? ''),
            'stateEn'   => (string) ($item['stateEn'] ?? ''),
            'countryHi' => (string) ($item['countryHi'] ?? ''),
            'countryEn' => (string) ($item['countryEn'] ?? ''),
            'lat'       => (float) ($item['lat'] ?? 0.0),
            'lon'       => (float) ($item['lon'] ?? 0.0),
            'tz'        => (string) ($item['tz'] ?? 'UTC'),
        ];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function search(string $query, int $limit = 25, bool $allowRemote = true): array
    {
        $limit = max(1, min(100, $limit));
        $q = $this->lower(trim(preg_replace('/\s+/', ' ', $query) ?? ''));
        $all = $this->all();

        if ($q === '') {
            return array_map([$this, 'formatItem'], array_slice($all, 0, $limit));
        }

        $scored = [];
        foreach ($all as $item) {
            $s = $this->score($item, $q);
            if ($s > 0) {
                $scored[] = ['score' => $s, 'item' => $item];
            }
        }
        usort($scored, static function (array $a, array $b): int {
            if ($a['score'] !== $b['score']) {
                return $b['score'] <=> $a['score'];
            }
            return strcmp((string) ($a['item']['nameEn'] ?? ''), (string) ($b['item']['nameEn'] ?? ''));
        });

        $results = array_map(fn(array $r): array => $this->formatItem($r['item']), array_slice($scored, 0, $limit));

        if ($allowRemote && $this->nominatimEnabled && count($results) < min(3, $limit) && function_exists('curl_init')) {
            $extras = $this->nominatimSearch($query, min(10, $limit));
            $seen = [];
            foreach ($results as $r) {
                $seen[round($r['lat'], 2) . ',' . round($r['lon'], 2)] = true;
            }
            foreach ($extras as $ex) {
                $k = round($ex['lat'], 2) . ',' . round($ex['lon'], 2);
                if (!isset($seen[$k])) {
                    $seen[$k] = true;
                    $results[] = $ex;
                }
                if (count($results) >= $limit) {
                    break;
                }
            }
        }

        return $results;
    }

    /**
     * @return list<array<string,mixed>>
     */
    private function nominatimSearch(string $query, int $limit): array
    {
        $url = 'https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit='
            . $limit . '&q=' . rawurlencode(trim($query));

        $ch = curl_init($url);
        if ($ch === false) {
            return [];
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => $this->nominatimTimeout,
            CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_HTTPHEADER     => ['User-Agent: JyotishamDrikPanchangPHP/3.0 (https://jyotisham.dgmine.in/engine)'],
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $resp = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (!is_string($resp) || $code !== 200) {
            return [];
        }
        $rows = json_decode($resp, true);
        if (!is_array($rows)) {
            return [];
        }

        $out = [];
        foreach ($rows as $r) {
            if (!isset($r['lat'], $r['lon'])) {
                continue;
            }
            $lat = (float) $r['lat'];
            $lon = (float) $r['lon'];
            $addr = is_array($r['address'] ?? null) ? $r['address'] : [];
            $nameEn = (string) ($addr['city'] ?? $addr['town'] ?? $addr['village'] ?? $addr['county'] ?? $r['name'] ?? explode(',', (string) ($r['display_name'] ?? $query))[0]);
            $out[] = [
                'nameHi'    => $nameEn,
                'nameEn'    => $nameEn,
                'stateHi'   => (string) ($addr['state'] ?? ''),
                'stateEn'   => (string) ($addr['state'] ?? ''),
                'countryHi' => (string) ($addr['country'] ?? ''),
                'countryEn' => (string) ($addr['country'] ?? ''),
                'lat'       => round($lat, 4),
                'lon'       => round($lon, 4),
                'tz'        => $this->resolveTimezone($lat, $lon),
            ];
        }
        return $out;
    }

    /**
     * Resolves an exact IANA timezone for (lat, lon) using nearest bundled city
     * within ~800 km (great-circle distance), falling back to India bbox check
     * and Etc/GMT longitude offset.
     */
    public function resolveTimezone(float $lat, float $lon): string
    {
        // Fast exact bounding-box check for India (IST, no DST)
        if ($lat >= 6.5 && $lat <= 37.2 && $lon >= 68.0 && $lon <= 97.5) {
            return 'Asia/Kolkata';
        }

        $bestDist = INF;
        $bestTz = null;
        foreach ($this->all() as $item) {
            $iLat = (float) ($item['lat'] ?? 0.0);
            $iLon = (float) ($item['lon'] ?? 0.0);
            $d = $this->haversineKm($lat, $lon, $iLat, $iLon);
            if ($d < $bestDist) {
                $bestDist = $d;
                $bestTz = (string) ($item['tz'] ?? '');
            }
        }
        if ($bestTz !== null && $bestTz !== '' && $bestDist <= 1000.0 && Astronomy::isValidTimezone($bestTz)) {
            return $bestTz;
        }

        $offsetHours = (int) round($lon / 15.0);
        if ($offsetHours === 0) {
            return 'UTC';
        }
        $sign = $offsetHours > 0 ? '-' : '+';
        return 'Etc/GMT' . $sign . abs($offsetHours);
    }

    private function haversineKm(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $r = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat / 2.0) ** 2
           + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2.0) ** 2;
        return 2.0 * $r * asin(min(1.0, sqrt($a)));
    }
}
