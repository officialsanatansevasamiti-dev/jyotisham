<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

use InvalidArgumentException;

/**
 * Complete Vedic Panchang (Drik Ganita) Orchestrator — Pure PHP 8.1+
 * Delegates cleanly to TimeSystem, Astronomy, Lagna, Muhurat, Special, and Constants.
 * Zero dummy/mock/hardcoded Panchang values.
 */
final class Panchang
{
    /**
     * @return array<string,mixed>
     */
    public static function daily(
        string $dateStr,
        float $lat,
        float $lon,
        string $tz,
        string $locationName = ''
    ): array {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateStr)) {
            throw new InvalidArgumentException("Invalid date format (expected YYYY-MM-DD): {$dateStr}");
        }
        if ($lat < -90.0 || $lat > 90.0) {
            throw new InvalidArgumentException("Invalid latitude: {$lat}");
        }
        if ($lon < -180.0 || $lon > 180.0) {
            throw new InvalidArgumentException("Invalid longitude: {$lon}");
        }
        if (!TimeSystem::isValidTimezone($tz)) {
            throw new InvalidArgumentException("Invalid IANA timezone: {$tz}");
        }

        $nextDateStr      = TimeSystem::addDays($dateStr, 1);
        $afterNextDateStr = TimeSystem::addDays($dateStr, 2);
        $prevDateStr      = TimeSystem::addDays($dateStr, -1);

        $mid0    = TimeSystem::localMidnightUnix($dateStr, $tz);
        $mid1    = TimeSystem::localMidnightUnix($nextDateStr, $tz);
        $mid2    = TimeSystem::localMidnightUnix($afterNextDateStr, $tz);
        $midPrev = TimeSystem::localMidnightUnix($prevDateStr, $tz);

        $rawSr     = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $mid0, $mid1);
        $rawSs     = Astronomy::findLocalRiseSet('Sun', $lat, $lon, -1, $mid0, $mid1);
        $rawNextSr = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $mid1, $mid2);

        $isPolarEdge = ($rawSr === null || $rawSs === null || $rawNextSr === null);
        $sr          = $rawSr     ?? ($mid0 + 6.0 * 3600.0);
        $ss          = $rawSs     ?? ($mid0 + 18.0 * 3600.0);
        $nextSr      = $rawNextSr ?? ($mid1 + 6.0 * 3600.0);

        $prevSr = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $midPrev, $mid0) ?? ($midPrev + 6.0 * 3600.0);
        $prevSs = Astronomy::findLocalRiseSet('Sun', $lat, $lon, -1, $midPrev, $mid0) ?? ($midPrev + 18.0 * 3600.0);

        $moonrise = Astronomy::findLocalRiseSet('Moon', $lat, $lon, 1, $mid0, $mid1);
        $moonset  = Astronomy::findLocalRiseSet('Moon', $lat, $lon, -1, $mid0, $mid1);

        $dayDur   = max(1.0, $ss - $sr);
        $nightDur = max(1.0, $nextSr - $ss);

        $wd        = TimeSystem::localWeekday($sr, $tz);
        $prevWd    = TimeSystem::localWeekday($prevSr, $tz);
        $weekdayHi = Constants::WEEKDAY_HI[$wd];
        $weekdayEn = Constants::WEEKDAY_EN[$wd];

        $ayTrue = Astronomy::getLahiriAyanamsha($sr, true);
        $ayMean = Astronomy::getLahiriAyanamsha($sr, false);
        $jdUT   = Astronomy::unixToJdUT($sr);

        $sunSid     = Astronomy::getSunSiderealLon($sr);
        $sunSidNext = Astronomy::getSunSiderealLon($nextSr);
        $moonSid    = Astronomy::getMoonSiderealLon($sr);

        $sunRashiIdx     = ((int) floor($sunSid / 30.0)) % 12;
        $sunRashiNextIdx = ((int) floor($sunSidNext / 30.0)) % 12;
        $moonRashiIdx    = ((int) floor($moonSid / 30.0)) % 12;

        $illum    = Astronomy::getMoonIllumination($sr);
        $isWaxing = $illum['elongation'] < 180.0;
        $pakshaHi = $isWaxing ? 'शुक्ल' : 'कृष्ण';
        $pakshaEn = $isWaxing ? 'Shukla' : 'Krishna';

        // Core Panchang angular callables
        $moonFn  = static fn(float $t): float => Astronomy::getMoonSiderealLon($t);
        $tithiFn = static fn(float $t): float => Astronomy::norm360(Astronomy::getMoonSiderealLon($t) - Astronomy::getSunSiderealLon($t));
        $yogaFn  = static fn(float $t): float => Astronomy::norm360(Astronomy::getMoonSiderealLon($t) + Astronomy::getSunSiderealLon($t));

        // Moon Rashi transitions (sunrise to next sunrise)
        $mSegs = Astronomy::findAngleSegments($moonFn, 30.0, $sr, $nextSr, 900.0);
        $moonRashiTransitions = [];
        foreach ($mSegs as $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($moonFn, 30.0, $sr, 216000.0, 1800.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($moonFn, 30.0, $nextSr, 216000.0, 1800.0) : $seg['end'];
            $moonRashiTransitions[] = [
                'rashiIndex' => $seg['index'],
                'rashiHi'    => Constants::RASHI_HI[$seg['index']],
                'rashiEn'    => Constants::RASHI_EN[$seg['index']],
                'start'      => TimeSystem::dual($aStart, $sr, $tz, $dateStr),
                'end'        => TimeSystem::dual($aEnd, $sr, $tz, $dateStr),
            ];
        }
        $moonChanged   = count($mSegs) > 1;
        $moonRashiTill = $moonChanged
            ? TimeSystem::dual($mSegs[0]['end'], $sr, $tz, $dateStr)
            : $moonRashiTransitions[0]['end'];
        $moonRashiNext = $moonChanged
            ? Constants::RASHI_HI[$mSegs[1]['index']]
            : Constants::RASHI_HI[($moonRashiIdx + 1) % 12];

        // Samvat, Maas, Ayan, Ritu
        $samvat = Special::samvat($sr, $sunSid);

        // Tithis (all active sunrise-to-next-sunrise)
        $tSegs = Astronomy::findAngleSegments($tithiFn, 12.0, $sr, $nextSr, 900.0);
        $tithis = [];
        foreach ($tSegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($tithiFn, 12.0, $sr, 115200.0, 1200.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($tithiFn, 12.0, $nextSr, 115200.0, 1200.0) : $seg['end'];
            $idx    = $seg['index'];
            $tpHi   = $idx < 15 ? 'शुक्ल' : 'कृष्ण';
            $tpEn   = $idx < 15 ? 'Shukla' : 'Krishna';
            $tithis[] = [
                'index'             => $idx,
                'tithiNum1To30'     => $idx + 1,
                'nameHi'            => Constants::TITHI_HI[$idx],
                'fullNameHi'        => "{$tpHi} पक्ष " . Constants::TITHI_HI[$idx],
                'nameEn'            => "{$tpEn} " . Constants::TITHI_EN[$idx],
                'pakshaHi'          => $tpHi,
                'pakshaEn'          => $tpEn,
                'isActiveAtSunrise' => ($i === 0),
                'start'             => TimeSystem::dual($aStart, $sr, $tz, $dateStr),
                'end'               => TimeSystem::dual($aEnd, $sr, $tz, $dateStr),
            ];
        }

        // Nakshatras (all active sunrise-to-next-sunrise, with Pada 1–4)
        $nakStep = 360.0 / 27.0;
        $nSegs   = Astronomy::findAngleSegments($moonFn, $nakStep, $sr, $nextSr, 900.0);
        $nakshatras = [];
        foreach ($nSegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($moonFn, $nakStep, $sr, 115200.0, 1200.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($moonFn, $nakStep, $nextSr, 115200.0, 1200.0) : $seg['end'];
            $idx    = $seg['index'];
            $refT   = $i === 0 ? $sr : min($aStart + 1.0, $aEnd);
            $mLon   = $moonFn($refT);
            $frac   = ($mLon / $nakStep) - floor($mLon / $nakStep);
            $pada   = ((int) floor($frac * 4.0)) + 1;

            $padaStep = $nakStep / 4.0;
            $pBase    = $idx * 4;
            $padas    = [];
            for ($p = 1; $p <= 4; $p++) {
                $pLo = $aStart - 60.0;
                $pHi = $aEnd + 60.0;
                $pS  = $p === 1 ? $aStart : Astronomy::bisectAngleCrossing($moonFn, Astronomy::norm360(($pBase + $p - 1) * $padaStep), $pLo, $pHi, 1.0);
                $pE  = $p === 4 ? $aEnd   : Astronomy::bisectAngleCrossing($moonFn, Astronomy::norm360(($pBase + $p) * $padaStep), $pLo, $pHi, 1.0);
                $padas[] = [
                    'pada'  => $p,
                    'start' => TimeSystem::dual($pS, $sr, $tz, $dateStr),
                    'end'   => TimeSystem::dual($pE, $sr, $tz, $dateStr),
                ];
            }

            $nakshatras[] = [
                'index'             => $idx,
                'nameHi'            => Constants::NAKSHATRA_HI[$idx],
                'nameEn'            => Constants::NAKSHATRA_EN[$idx],
                'lordHi'            => Constants::NAKSHATRA_LORD_HI[$idx],
                'pada'              => $pada,
                'isActiveAtSunrise' => ($i === 0),
                'start'             => TimeSystem::dual($aStart, $sr, $tz, $dateStr),
                'end'               => TimeSystem::dual($aEnd, $sr, $tz, $dateStr),
                'padas'             => $padas,
            ];
        }

        // Yogas (all active sunrise-to-next-sunrise)
        $ySegs = Astronomy::findAngleSegments($yogaFn, $nakStep, $sr, $nextSr, 900.0);
        $yogas = [];
        foreach ($ySegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($yogaFn, $nakStep, $sr, 115200.0, 1200.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($yogaFn, $nakStep, $nextSr, 115200.0, 1200.0) : $seg['end'];
            $yogas[] = [
                'index'             => $seg['index'],
                'nameHi'            => Constants::YOGA_HI[$seg['index']],
                'nameEn'            => Constants::YOGA_EN[$seg['index']],
                'isActiveAtSunrise' => ($i === 0),
                'start'             => TimeSystem::dual($aStart, $sr, $tz, $dateStr),
                'end'               => TimeSystem::dual($aEnd, $sr, $tz, $dateStr),
            ];
        }

        // Karans (all active sunrise-to-next-sunrise, flagging Vishti/Bhadra)
        $kSegs = Astronomy::findAngleSegments($tithiFn, 6.0, $sr, $nextSr, 600.0);
        $karans = [];
        foreach ($kSegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($tithiFn, 6.0, $sr, 64800.0, 600.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($tithiFn, 6.0, $nextSr, 64800.0, 600.0) : $seg['end'];
            $kNum   = $seg['index'] + 1;
            $km     = Constants::getKaranFromNumber($kNum);
            $karans[] = [
                'index'             => $km['karanIndex'],
                'karanNum'          => $kNum,
                'nameHi'            => Constants::KARAN_HI[$km['karanIndex']],
                'nameEn'            => Constants::KARAN_EN[$km['karanIndex']],
                'isBhadra'          => $km['isBhadra'],
                'isActiveAtSunrise' => ($i === 0),
                'start'             => TimeSystem::dual($aStart, $sr, $tz, $dateStr),
                'end'               => TimeSystem::dual($aEnd, $sr, $tz, $dateStr),
            ];
        }

        // Delegated modular calculations
        $muhurat    = Muhurat::calculate($sr, $ss, $nextSr, $wd, $tz, $dateStr);
        $hora       = Muhurat::hora($sr, $ss, $nextSr, $mid0, $mid1, $prevSr, $prevSs, $wd, $prevWd, $tz, $dateStr);
        $choghadiya = Muhurat::choghadiya($sr, $ss, $nextSr, $wd, $tz, $dateStr);
        $lagna      = Lagna::transitions($sr, $nextSr, $lat, $lon, $tz, $dateStr);
        $planets    = Lagna::planets($sr, $ayTrue);
        $bal        = Special::bal($nakshatras[0]['index'], $moonRashiIdx);
        $festivals  = Special::festivals(
            $tithis,
            $nakshatras,
            $wd,
            $samvat['amantIndex'],
            $samvat['purnimantIndex'],
            $samvat['isAdhikMaas'],
            $sunRashiIdx,
            $sunRashiNextIdx
        );

        // Summary dual timestamps & formatted Hindi share text
        $srDual     = TimeSystem::dual($sr, $sr, $tz, $dateStr);
        $ssDual     = TimeSystem::dual($ss, $sr, $tz, $dateStr);
        $mrDual     = $moonrise !== null ? TimeSystem::dual($moonrise, $sr, $tz, $dateStr) : null;
        $msDual     = $moonset  !== null ? TimeSystem::dual($moonset, $sr, $tz, $dateStr) : null;
        $noonDual   = TimeSystem::dual($sr + $dayDur / 2.0, $sr, $tz, $dateStr);
        $nowDual    = TimeSystem::dual((float) time(), $sr, $tz, $dateStr);
        $utcOffset  = TimeSystem::utcOffset($sr, $tz);
        $locDisplay = $locationName !== '' ? $locationName : sprintf('%.2f°N, %.2f°E', $lat, $lon);

        $dinKaal   = TimeSystem::duration($dayDur);
        $ratriKaal = TimeSystem::duration($nightDur);

        $abhijit    = $muhurat['abhijit'];
        $rahuKaal   = $muhurat['rahuKaal'];
        $yamaganda  = $muhurat['yamaganda'];
        $gulika     = $muhurat['gulika'];
        $kantaka    = $muhurat['kantaka'];
        $yamaghanta = $muhurat['yamaghanta'];
        $kulika     = $muhurat['kulika'];
        $kalavela   = $muhurat['kalavela'];
        $dushtText  = implode(', ', array_map(static fn(array $d): string => "{$d['start']['standard']} से {$d['end']['standard']}", $muhurat['dushtMuhurta']));

        $tithiText      = implode(' | ', array_map(static fn(array $t): string => "{$t['fullNameHi']} ({$t['end']['label']} तक)", $tithis));
        $nakText        = implode(' | ', array_map(static fn(array $n): string => "{$n['nameHi']} चरण-{$n['pada']} ({$n['end']['label']} तक)", $nakshatras));
        $yogaText       = implode(' | ', array_map(static fn(array $y): string => "{$y['nameHi']} ({$y['end']['label']} तक)", $yogas));
        $karanText      = implode(' | ', array_map(static fn(array $k): string => "{$k['nameHi']} ({$k['end']['label']} तक)", $karans));
        $festLine       = count($festivals) > 0 ? "\n🎉 व्रत/त्योहार: " . implode(', ', array_column($festivals, 'nameHi')) . "\n" : '';
        $wedNote        = $abhijit['wednesdayCaution'] ? ' (बुधवार वर्ज्य)' : '';
        $moonChangeText = $moonChanged ? " ({$moonRashiTill['label']} तक, बाद में {$moonRashiNext})" : '';
        $mrText         = $mrDual !== null ? $mrDual['standard'] : 'नहीं';
        $msText         = $msDual !== null ? $msDual['standard'] : 'नहीं';
        $taraNames      = implode(', ', array_column($bal['tarabala'], 'nameHi'));
        $chandraNames   = implode(', ', array_column($bal['chandrabala'], 'nameHi'));

        $shareText = "॥ श्री सनातनम् दैनिक पंचांग ॥\n"
            . "📅 दिनांक: {$dateStr} ({$weekdayHi})\n"
            . "📍 स्थान: {$locDisplay}\n"
            . "🕰️ विक्रम संवत {$samvat['vikram']} ({$samvat['vikramSamvatsar']}) | शक संवत {$samvat['shaka']} | {$samvat['purnimantMaas']} मास ({$pakshaHi} पक्ष)\n"
            . "🧭 अयन: {$samvat['ayan']} | ऋतु: {$samvat['ritu']}\n"
            . "{$festLine}\n"
            . "☀️ सूर्योदय: {$srDual['standard']} | सूर्यास्त: {$ssDual['standard']}\n"
            . "⏱️ दिनमान: {$dinKaal['standard']} ({$dinKaal['vedic']})\n"
            . "🌙 चन्द्रोदय: {$mrText} | चन्द्रास्त: {$msText}\n"
            . "🌙 चन्द्र राशि: " . Constants::RASHI_HI[$moonRashiIdx] . "{$moonChangeText}\n\n"
            . "🔹 तिथि: {$tithiText}\n"
            . "🔹 नक्षत्र: {$nakText}\n"
            . "🔹 योग: {$yogaText}\n"
            . "🔹 करण: {$karanText}\n\n"
            . "✨ शुभ एवं अशुभ मुहूर्त:\n"
            . "• अभिजीत मुहूर्त: {$abhijit['start']['standard']} से {$abhijit['end']['standard']}{$wedNote}\n"
            . "• राहु काल: {$rahuKaal['start']['standard']} से {$rahuKaal['end']['standard']}\n"
            . "• यमगण्ड: {$yamaganda['start']['standard']} से {$yamaganda['end']['standard']}\n"
            . "• गुलिक काल: {$gulika['start']['standard']} से {$gulika['end']['standard']}\n"
            . "• दुष्टमुहूर्त: {$dushtText}\n"
            . "• कंटक: {$kantaka['start']['standard']} से {$kantaka['end']['standard']}\n"
            . "• यमघण्ट: {$yamaghanta['start']['standard']} से {$yamaghanta['end']['standard']}\n"
            . "• कुलिक: {$kulika['start']['standard']} से {$kulika['end']['standard']}\n"
            . "• कालवेला/अर्द्धयाम: {$kalavela['start']['standard']} से {$kalavela['end']['standard']}\n"
            . "• दिशा शूल: " . Constants::DISHA_SHOOL_HI[$wd] . " (परिहार: " . Constants::DISHA_SHOOL_PARIHAR_HI[$wd] . ")\n\n"
            . "🌟 ताराबल: {$taraNames}\n"
            . "🌙 चन्द्रबल: {$chandraNames}\n\n"
            . "🔗 संपूर्ण लाइव पंचांग, चौघड़िया, होरा व लग्न कुंडली देखें:\n"
            . "https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang";

        unset($samvat['amantIndex'], $samvat['purnimantIndex']);

        return [
            'meta' => [
                'date'                => $dateStr,
                'weekday'             => $weekdayEn,
                'weekdayHi'           => $weekdayHi,
                'weekdayIndex'        => $wd,
                'location'            => ['name' => $locDisplay, 'lat' => $lat, 'lon' => $lon, 'tz' => $tz],
                'ayanamsha'           => [
                    'method'      => 'Lahiri Chitrapaksha (IAE / SE_SIDM_LAHIRI)',
                    'decimal'     => round($ayTrue, 6),
                    'meanDecimal' => round($ayMean, 6),
                    'formatted'   => TimeSystem::dms($ayTrue),
                ],
                'calculationStandard' => 'PHP Drik Ganita (Meeus/ELP2000-82, True Equinox of Date, Upper Limb + -0.8333° refraction, True Lunar Node)',
                'julianDateUT'        => round($jdUT, 6),
                'timezone'            => $tz,
                'utcOffset'           => $utcOffset,
                'isPolarEdge'         => $isPolarEdge,
                'standardTimeNow'     => $nowDual['standard'],
                'vedicTimeNow'        => $nowDual['vedic'],
            ],
            'sun' => [
                'sunrise'           => $srDual,
                'sunset'            => $ssDual,
                'nextSunrise'       => TimeSystem::dual($nextSr, $sr, $tz, $dateStr),
                'solarNoon'         => $noonDual,
                'dinKaal'           => $dinKaal,
                'ratriKaal'         => $ratriKaal,
                'suryaRashi'        => Constants::RASHI_HI[$sunRashiIdx],
                'suryaRashiEn'      => Constants::RASHI_EN[$sunRashiIdx],
                'suryaRashiIndex'   => $sunRashiIdx,
                'siderealLongitude' => round($sunSid, 4),
                'degreeStr'         => TimeSystem::dms(fmod($sunSid, 30.0)),
            ],
            'moon' => [
                'moonrise'              => $mrDual,
                'moonset'               => $msDual,
                'moonRashi'             => Constants::RASHI_HI[$moonRashiIdx],
                'moonRashiEn'           => Constants::RASHI_EN[$moonRashiIdx],
                'moonRashiIndex'        => $moonRashiIdx,
                'moonRashiTill'         => $moonRashiTill,
                'moonRashiNext'         => $moonRashiNext,
                'moonRashiChangedToday' => $moonChanged,
                'rashiTransitions'      => $moonRashiTransitions,
                'siderealLongitude'     => round($moonSid, 4),
                'degreeStr'             => TimeSystem::dms(fmod($moonSid, 30.0)),
                'illumination'          => sprintf('%.1f%%', $illum['fraction'] * 100.0),
                'phaseFraction'         => round($illum['fraction'], 4),
                'phaseAngle'            => round($illum['phaseAngle'], 2),
                'elongation'            => round($illum['elongation'], 2),
                'isWaxing'              => $isWaxing,
                'paksha'                => $pakshaHi,
                'pakshaEn'              => $pakshaEn,
            ],
            'samvat' => $samvat,
            'panchang' => [
                'tithi'     => $tithis,
                'nakshatra' => $nakshatras,
                'yoga'      => $yogas,
                'karan'     => $karans,
            ],
            'muhurat'    => $muhurat,
            'hora'       => $hora,
            'choghadiya' => $choghadiya,
            'lagna'      => $lagna,
            'planets'    => $planets,
            'bal'        => $bal,
            'festivals'  => $festivals,
            'shareText'  => $shareText,
        ];
    }

    /**
     * Convenience delegate to Special::rahuWeek().
     *
     * @return list<array<string,mixed>>
     */
    public static function rahuWeek(string $dateStr, float $lat, float $lon, string $tz): array
    {
        return Special::rahuWeek($dateStr, $lat, $lon, $tz);
    }

    /**
     * Convenience delegate to Special::panchak().
     *
     * @return list<array<string,mixed>>
     */
    public static function panchak(string $yearMonth, float $lat, float $lon, string $tz): array
    {
        return Special::panchak($yearMonth, $lat, $lon, $tz);
    }

    /**
     * Convenience delegate to Special::bhadra().
     *
     * @return list<array<string,mixed>>
     */
    public static function bhadra(string $yearMonth, float $lat, float $lon, string $tz): array
    {
        return Special::bhadra($yearMonth, $lat, $lon, $tz);
    }
}
