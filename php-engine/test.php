<?php
declare(strict_types=1);

/**
 * CLI & Browser Verification Test Suite for Pure PHP 8.1+ Drik Panchang Engine (v4.0)
 * Run via CLI: php test.php
 * Or visit : https://jyotisham.dgmine.in/test.php
 */

$isCli = PHP_SAPI === 'cli';
if (!$isCli) {
    header('Content-Type: text/plain; charset=UTF-8');
}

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
use Jyotisham\Engine\Lagna;
use Jyotisham\Engine\Locations;
use Jyotisham\Engine\Muhurat;
use Jyotisham\Engine\Panchang;
use Jyotisham\Engine\Special;
use Jyotisham\Engine\TimeSystem;

$passed = 0;
$failed = 0;

function check(string $label, callable $fn): void
{
    global $passed, $failed;
    try {
        $fn();
        $passed++;
        echo "  [PASS] {$label}\n";
    } catch (\Throwable $e) {
        $failed++;
        echo "  [FAIL] {$label} -> {$e->getMessage()}\n";
    }
}

function assertTrue(bool $cond, string $msg): void
{
    if (!$cond) {
        throw new \RuntimeException($msg);
    }
}

function assertDualTime(mixed $dt, string $label): void
{
    assertTrue(is_array($dt), "{$label} must be array");
    assertTrue((bool) preg_match('/^\d{2}:\d{2}:\d{2}\s(AM|PM)$/', (string) ($dt['standard'] ?? '')), "{$label}.standard invalid");
    assertTrue((bool) preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/', (string) ($dt['iso'] ?? '')), "{$label}.iso invalid");
    assertTrue((bool) preg_match('/^\d{2}\sघटी\s\d{2}\sपल\s\d{2}\sविपल$/u', (string) ($dt['vedic'] ?? '')), "{$label}.vedic invalid");
    assertTrue(isset($dt['nextDay']) && is_bool($dt['nextDay']), "{$label}.nextDay missing");
}

echo "=== JYOTISHAM PHP 8.1+ DRIK PANCHANG ENGINE v4.0 — AUDIT SUITE ===\n";
echo "PHP Version: " . PHP_VERSION . "\n\n";

echo ">> Core & Module Wiring\n";
check('Config & Core classes loadable', function (): void {
    $cfg = require __DIR__ . '/config.php';
    assertTrue(is_array($cfg) && ($cfg['version'] ?? '') === '4.0.0-php', 'Unexpected config version');
    assertTrue(class_exists(Response::class), 'Response class missing');
    assertTrue(class_exists(Cache::class), 'Cache class missing');
    assertTrue(class_exists(TimeSystem::class), 'TimeSystem class missing');
    assertTrue(class_exists(Lagna::class), 'Lagna class missing');
    assertTrue(class_exists(Muhurat::class), 'Muhurat class missing');
    assertTrue(class_exists(Special::class), 'Special class missing');
});

check('Cache write/read round-trip in temp dir', function (): void {
    $tmpDir = sys_get_temp_dir() . '/jyotisham_test_' . bin2hex(random_bytes(4));
    $cache = new Cache($tmpDir, 60, true);
    $cache->set('test|key', ['ok' => true, 'n' => 42]);
    $hit = $cache->get('test|key');
    assertTrue(is_array($hit) && ($hit['n'] ?? null) === 42, 'Cache read mismatch');
    assertTrue($cache->count() === 1, 'Cache count mismatch');
    foreach (@glob($tmpDir . '/*') ?: [] as $f) {
        @unlink($f);
    }
    @rmdir($tmpDir);
});

check('TimeSystem timezone validation & Vedic clock math', function (): void {
    assertTrue(TimeSystem::isValidTimezone('Asia/Kolkata'), 'Asia/Kolkata should be valid');
    assertTrue(TimeSystem::isValidTimezone('America/New_York'), 'America/New_York should be valid');
    assertTrue(!TimeSystem::isValidTimezone('Mars/Olympus'), 'Mars/Olympus should be invalid');
    $v = TimeSystem::formatVedic(1440); // exactly 1 Ghati (24 min)
    assertTrue($v['vedic'] === '01 घटी 00 पल 00 विपल', "Expected 1 Ghati, got {$v['vedic']}");
    assertTrue(TimeSystem::dms(24.5) === "24° 30' 00\"", 'DMS format mismatch');
});

echo "\n";

$cases = [
    ['name' => 'Morena, MP (India)', 'date' => '2026-12-30', 'lat' => 26.50, 'lon' => 78.00,  'tz' => 'Asia/Kolkata'],
    ['name' => 'New York (USA)',     'date' => '2026-12-30', 'lat' => 40.71, 'lon' => -74.01, 'tz' => 'America/New_York'],
];

foreach ($cases as $tc) {
    echo ">> Daily Panchang: {$tc['name']} | {$tc['date']} | {$tc['tz']}\n";
    $d = Panchang::daily($tc['date'], $tc['lat'], $tc['lon'], $tc['tz'], $tc['name']);
    echo "   Ayanamsha : {$d['meta']['ayanamsha']['formatted']} ({$d['meta']['ayanamsha']['decimal']}°)\n";
    echo "   Sunrise   : {$d['sun']['sunrise']['standard']} | {$d['sun']['sunrise']['iso']} | {$d['sun']['sunrise']['vedic']}\n";
    echo "   Sunset    : {$d['sun']['sunset']['standard']} | {$d['sun']['sunset']['vedic']} | DinKaal: {$d['sun']['dinKaal']['standard']}\n";
    echo "   Moon      : {$d['moon']['moonRashi']} ({$d['moon']['degreeStr']}) | Illum: {$d['moon']['illumination']} | Paksha: {$d['moon']['paksha']}\n";
    echo "   MoonRise  : " . ($d['moon']['moonrise']['label'] ?? 'None') . " | MoonSet: " . ($d['moon']['moonset']['label'] ?? 'None') . "\n";
    echo "   Samvat    : Vikram {$d['samvat']['vikram']} ({$d['samvat']['vikramSamvatsar']}) | Shaka {$d['samvat']['shaka']} ({$d['samvat']['shakaSamvatsar']}) | Kali {$d['samvat']['kali']} | {$d['samvat']['purnimantMaas']} / {$d['samvat']['amantMaas']}\n";
    echo "   Tithi     : " . implode(' ; ', array_map(fn($t) => "{$t['fullNameHi']} -> {$t['end']['label']}", $d['panchang']['tithi'])) . "\n";
    echo "   Nakshatra : " . implode(' ; ', array_map(fn($n) => "{$n['nameHi']} P{$n['pada']} -> {$n['end']['label']}", $d['panchang']['nakshatra'])) . "\n";
    echo "   Yoga      : " . implode(' ; ', array_map(fn($y) => "{$y['nameHi']} -> {$y['end']['label']}", $d['panchang']['yoga'])) . "\n";
    echo "   Karan     : " . implode(' ; ', array_map(fn($k) => $k['nameHi'] . ($k['isBhadra'] ? '(BHADRA)' : '') . " -> {$k['end']['label']}", $d['panchang']['karan'])) . "\n";
    echo "   Rahu Kaal : {$d['muhurat']['rahuKaal']['start']['standard']} - {$d['muhurat']['rahuKaal']['end']['standard']}\n";
    echo "   Abhijit   : {$d['muhurat']['abhijit']['start']['standard']} - {$d['muhurat']['abhijit']['end']['standard']}\n";
    echo "   Lagna SR  : {$d['lagna']['currentLagnaRashi']} ({$d['lagna']['sunriseDegree']}°) | Transitions: " . count($d['lagna']['transitions']) . "\n";
    echo "   Planets   : " . implode(' | ', array_map(fn($p) => "{$p['shortHi']}:{$p['rashiHi']}({$p['degreeStr']})" . ($p['isRetrograde'] ? 'R' : ''), $d['planets'])) . "\n";
    echo "   Festivals : " . (count($d['festivals']) ? implode(', ', array_column($d['festivals'], 'nameHi')) : 'None') . "\n";

    check("{$tc['name']}: Dynamic Lahiri Ayanamsha ~24.237°", fn() => assertTrue($d['meta']['ayanamsha']['decimal'] > 24.20 && $d['meta']['ayanamsha']['decimal'] < 24.27, 'Out of range'));
    check("{$tc['name']}: DualTime valid everywhere", function () use ($d): void {
        assertDualTime($d['sun']['sunrise'], 'sunrise');
        assertDualTime($d['sun']['sunset'], 'sunset');
        assertDualTime($d['muhurat']['rahuKaal']['start'], 'rahuKaal.start');
        assertDualTime($d['muhurat']['abhijit']['end'], 'abhijit.end');
        assertDualTime($d['panchang']['tithi'][0]['end'], 'tithi[0].end');
        assertDualTime($d['panchang']['nakshatra'][0]['end'], 'nakshatra[0].end');
        assertDualTime($d['hora']['sunriseToSunrise'][23]['end'], 'hora[23].end');
        assertDualTime($d['choghadiya']['night'][7]['end'], 'choghadiya.night[7].end');
        assertDualTime($d['lagna']['transitions'][0]['start'], 'lagna[0].start');
    });
    check("{$tc['name']}: Sunrise Lagna matches Sun within 2°", function () use ($d): void {
        $diff = abs(fmod($d['lagna']['sunriseDegree'] - $d['sun']['siderealLongitude'] + 540.0, 360.0) - 180.0);
        assertTrue($diff < 2.0, "Lagna-Sun diff: {$diff}");
    });
    check("{$tc['name']}: Hora(24+24), Choghadiya(8+8), DoGhati(30), Planets(9), Lagna(>=12)", function () use ($d): void {
        assertTrue(count($d['hora']['sunriseToSunrise']) === 24, 'hora sunrise != 24');
        assertTrue(count($d['hora']['midnightToMidnight']) === 24, 'hora midnight != 24');
        assertTrue(count($d['choghadiya']['day']) === 8, 'choghadiya day != 8');
        assertTrue(count($d['choghadiya']['night']) === 8, 'choghadiya night != 8');
        assertTrue(count($d['muhurat']['doGhati']) === 30, 'doGhati != 30');
        assertTrue(count($d['planets']) === 9, 'planets != 9');
        assertTrue(count($d['lagna']['transitions']) >= 12, 'lagna < 12');
    });
    echo "\n";
}

echo ">> Weekly Rahu Kaal Scan: 2026-12-30 (Morena, MP)\n";
$rahuWeek = Special::rahuWeek('2026-12-30', 26.50, 78.00, 'Asia/Kolkata');
check('RahuWeek returns 7 days (Sunday..Saturday)', function () use ($rahuWeek): void {
    assertTrue(count($rahuWeek) === 7, 'Count != 7');
    assertTrue($rahuWeek[0]['weekday'] === 'Sunday', 'First day != Sunday');
    assertTrue($rahuWeek[6]['weekday'] === 'Saturday', 'Last day != Saturday');
    assertDualTime($rahuWeek[3]['rahuKaal']['start'], 'rahuWeek[3].rahuKaal.start');
});

echo "\n>> Monthly Panchak Scan: 2026-12 (Morena, MP)\n";
$panchak = Special::panchak('2026-12', 26.50, 78.00, 'Asia/Kolkata');
foreach ($panchak as $p) {
    echo "   {$p['type']} | {$p['startDate']} ({$p['startWeekdayHi']}) {$p['start']['standard']} -> {$p['endDate']} ({$p['endWeekdayHi']}) {$p['end']['standard']} | {$p['durationHours']}h\n";
}
check('Panchak 2026-12 valid', fn() => assertTrue(count($panchak) >= 1 && $panchak[0]['durationHours'] > 95 && $panchak[0]['durationHours'] < 140, 'Invalid panchak'));

echo "\n>> Monthly Bhadra Scan: 2026-12 (Morena, MP)\n";
$bhadra = Special::bhadra('2026-12', 26.50, 78.00, 'Asia/Kolkata');
foreach ($bhadra as $b) {
    echo "   {$b['date']} ({$b['weekdayHi']}) {$b['start']['standard']} -> {$b['endDate']} {$b['end']['standard']} | {$b['tithiHi']} | Vaas: {$b['vaas']} | {$b['durationHours']}h\n";
}
check('Bhadra 2026-12 valid (7-10 intervals)', fn() => assertTrue(count($bhadra) >= 7 && count($bhadra) <= 10, 'Count: ' . count($bhadra)));

echo "\n>> Location Search (Hindi + English, offline)\n";
$loc = new Locations(__DIR__ . '/src/Data/locations.json', false);
foreach (['मुरैना', 'इंदौर', 'काशी', 'Morena', 'New York', 'London', 'Tokyo', 'Sydney'] as $q) {
    $res = $loc->search($q, 5, false);
    check("Search \"{$q}\"", fn() => assertTrue(count($res) >= 1, "No match for {$q}"));
}

echo "\n=== SUMMARY: {$passed} PASSED, {$failed} FAILED ===\n";
if ($isCli && $failed > 0) {
    exit(1);
}
