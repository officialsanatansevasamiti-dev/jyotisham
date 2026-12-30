<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;

/**
 * Complete Vedic Panchang (Drik Ganita) Engine — Pure PHP 8.1+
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
        if (!Astronomy::isValidTimezone($tz)) {
            throw new InvalidArgumentException("Invalid IANA timezone: {$tz}");
        }

        $nextDateStr      = Astronomy::addDaysToDateStr($dateStr, 1);
        $afterNextDateStr = Astronomy::addDaysToDateStr($dateStr, 2);
        $prevDateStr      = Astronomy::addDaysToDateStr($dateStr, -1);

        $mid0 = Astronomy::getLocalMidnightUnix($dateStr, $tz);
        $mid1 = Astronomy::getLocalMidnightUnix($nextDateStr, $tz);
        $mid2 = Astronomy::getLocalMidnightUnix($afterNextDateStr, $tz);
        $midPrev = Astronomy::getLocalMidnightUnix($prevDateStr, $tz);

        $rawSr     = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $mid0, $mid1);
        $rawSs     = Astronomy::findLocalRiseSet('Sun', $lat, $lon, -1, $mid0, $mid1);
        $rawNextSr = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $mid1, $mid2);

        $isPolarEdge = ($rawSr === null || $rawSs === null || $rawNextSr === null);
        $sr     = $rawSr     ?? ($mid0 + 6.0 * 3600.0);
        $ss     = $rawSs     ?? ($mid0 + 18.0 * 3600.0);
        $nextSr = $rawNextSr ?? ($mid1 + 6.0 * 3600.0);

        $moonrise = Astronomy::findLocalRiseSet('Moon', $lat, $lon, 1, $mid0, $mid1);
        $moonset  = Astronomy::findLocalRiseSet('Moon', $lat, $lon, -1, $mid0, $mid1);

        $dayDur   = max(1.0, $ss - $sr);
        $nightDur = max(1.0, $nextSr - $ss);

        $wd        = Astronomy::getLocalWeekday($sr, $tz);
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

        // Callables
        $moonFn  = static fn(float $t): float => Astronomy::getMoonSiderealLon($t);
        $tithiFn = static fn(float $t): float => Astronomy::norm360(Astronomy::getMoonSiderealLon($t) - Astronomy::getSunSiderealLon($t));
        $yogaFn  = static fn(float $t): float => Astronomy::norm360(Astronomy::getMoonSiderealLon($t) + Astronomy::getSunSiderealLon($t));
        $lagnaFn = static fn(float $t): float => Astronomy::getSiderealLagnaLon($t, $lat, $lon);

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
                'start'      => Astronomy::formatDualTime($aStart, $sr, $tz, $dateStr),
                'end'        => Astronomy::formatDualTime($aEnd, $sr, $tz, $dateStr),
            ];
        }
        $moonChanged = count($mSegs) > 1;
        $moonRashiTill = $moonChanged
            ? Astronomy::formatDualTime($mSegs[0]['end'], $sr, $tz, $dateStr)
            : $moonRashiTransitions[0]['end'];
        $moonRashiNext = $moonChanged
            ? Constants::RASHI_HI[$mSegs[1]['index']]
            : Constants::RASHI_HI[($moonRashiIdx + 1) % 12];

        // Samvat, Maas, Ayan, Ritu
        $samvat = self::computeSamvatAndMaas($sr, $sunSid, $isWaxing);

        // Tithis (all active sunrise-to-next-sunrise)
        $tSegs = Astronomy::findAngleSegments($tithiFn, 12.0, $sr, $nextSr, 900.0);
        $tithis = [];
        foreach ($tSegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($tithiFn, 12.0, $sr, 115200.0, 1200.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($tithiFn, 12.0, $nextSr, 115200.0, 1200.0) : $seg['end'];
            $idx = $seg['index'];
            $tpHi = $idx < 15 ? 'शुक्ल' : 'कृष्ण';
            $tpEn = $idx < 15 ? 'Shukla' : 'Krishna';
            $tithis[] = [
                'index'             => $idx,
                'tithiNum1To30'     => $idx + 1,
                'nameHi'            => Constants::TITHI_HI[$idx],
                'fullNameHi'        => "{$tpHi} पक्ष " . Constants::TITHI_HI[$idx],
                'nameEn'            => "{$tpEn} " . Constants::TITHI_EN[$idx],
                'pakshaHi'          => $tpHi,
                'pakshaEn'          => $tpEn,
                'isActiveAtSunrise' => ($i === 0),
                'start'             => Astronomy::formatDualTime($aStart, $sr, $tz, $dateStr),
                'end'               => Astronomy::formatDualTime($aEnd, $sr, $tz, $dateStr),
            ];
        }

        // Nakshatras (all active sunrise-to-next-sunrise, with Pada 1–4)
        $nakStep = 360.0 / 27.0;
        $nSegs = Astronomy::findAngleSegments($moonFn, $nakStep, $sr, $nextSr, 900.0);
        $nakshatras = [];
        foreach ($nSegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($moonFn, $nakStep, $sr, 115200.0, 1200.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($moonFn, $nakStep, $nextSr, 115200.0, 1200.0) : $seg['end'];
            $idx = $seg['index'];
            $refT = $i === 0 ? $sr : min($aStart + 1.0, $aEnd);
            $mLon = $moonFn($refT);
            $frac = ($mLon / $nakStep) - floor($mLon / $nakStep);
            $pada = ((int) floor($frac * 4.0)) + 1;

            $padaStep = $nakStep / 4.0;
            $pBase = $idx * 4;
            $padas = [];
            for ($p = 1; $p <= 4; $p++) {
                $pLo = $aStart - 60.0;
                $pHi = $aEnd + 60.0;
                $pS = $p === 1 ? $aStart : Astronomy::bisectAngleCrossing($moonFn, Astronomy::norm360(($pBase + $p - 1) * $padaStep), $pLo, $pHi, 1.0);
                $pE = $p === 4 ? $aEnd   : Astronomy::bisectAngleCrossing($moonFn, Astronomy::norm360(($pBase + $p) * $padaStep), $pLo, $pHi, 1.0);
                $padas[] = [
                    'pada'  => $p,
                    'start' => Astronomy::formatDualTime($pS, $sr, $tz, $dateStr),
                    'end'   => Astronomy::formatDualTime($pE, $sr, $tz, $dateStr),
                ];
            }

            $nakshatras[] = [
                'index'             => $idx,
                'nameHi'            => Constants::NAKSHATRA_HI[$idx],
                'nameEn'            => Constants::NAKSHATRA_EN[$idx],
                'lordHi'            => Constants::NAKSHATRA_LORD_HI[$idx],
                'pada'              => $pada,
                'isActiveAtSunrise' => ($i === 0),
                'start'             => Astronomy::formatDualTime($aStart, $sr, $tz, $dateStr),
                'end'               => Astronomy::formatDualTime($aEnd, $sr, $tz, $dateStr),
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
                'start'             => Astronomy::formatDualTime($aStart, $sr, $tz, $dateStr),
                'end'               => Astronomy::formatDualTime($aEnd, $sr, $tz, $dateStr),
            ];
        }

        // Karans (all active sunrise-to-next-sunrise, flagging Vishti/Bhadra)
        $kSegs = Astronomy::findAngleSegments($tithiFn, 6.0, $sr, $nextSr, 600.0);
        $karans = [];
        foreach ($kSegs as $i => $seg) {
            $aStart = $seg['clippedStart'] ? Astronomy::findSegmentStartBefore($tithiFn, 6.0, $sr, 64800.0, 600.0) : $seg['start'];
            $aEnd   = $seg['clippedEnd']   ? Astronomy::findSegmentEndAfter($tithiFn, 6.0, $nextSr, 64800.0, 600.0) : $seg['end'];
            $kNum = $seg['index'] + 1;
            $km = Constants::getKaranFromNumber($kNum);
            $karans[] = [
                'index'             => $km['karanIndex'],
                'karanNum'          => $kNum,
                'nameHi'            => Constants::KARAN_HI[$km['karanIndex']],
                'nameEn'            => Constants::KARAN_EN[$km['karanIndex']],
                'isBhadra'          => $km['isBhadra'],
                'isActiveAtSunrise' => ($i === 0),
                'start'             => Astronomy::formatDualTime($aStart, $sr, $tz, $dateStr),
                'end'               => Astronomy::formatDualTime($aEnd, $sr, $tz, $dateStr),
            ];
        }

        // Muhurats
        $octDur = $dayDur / 8.0;
        $makeOct = static fn(string $nameHi, int $oct, bool $good, string $desc): array => [
            'nameHi'        => $nameHi,
            'start'         => Astronomy::formatDualTime($sr + $oct * $octDur, $sr, $tz, $dateStr),
            'end'           => Astronomy::formatDualTime($sr + ($oct + 1) * $octDur, $sr, $tz, $dateStr),
            'isAuspicious'  => $good,
            'descriptionHi' => $desc,
        ];
        $rahuKaal  = $makeOct('राहु काल', Constants::RAHU_OCTANT[$wd], false, 'इस अवधि में शुभ व नवीन कार्य आरंभ नहीं किए जाते।');
        $yamaganda = $makeOct('यमगण्ड', Constants::YAMAGANDA_OCTANT[$wd], false, 'महत्वपूर्ण एवं मांगलिक कार्यों से बचें।');
        $gulika    = $makeOct('गुलिक काल', Constants::GULIKA_OCTANT[$wd], true, 'पारंपरिक रूप से इस काल में किए गए कार्य पुनरावृत्ति वाले होते हैं।');

        $dayMuhDur   = $dayDur / 15.0;
        $nightMuhDur = $nightDur / 15.0;
        $makeDayMuh   = static fn(int $idx1): array => [
            'start' => Astronomy::formatDualTime($sr + ($idx1 - 1) * $dayMuhDur, $sr, $tz, $dateStr),
            'end'   => Astronomy::formatDualTime($sr + $idx1 * $dayMuhDur, $sr, $tz, $dateStr),
        ];
        $makeNightMuh = static fn(int $idx1): array => [
            'start' => Astronomy::formatDualTime($ss + ($idx1 - 1) * $nightMuhDur, $sr, $tz, $dateStr),
            'end'   => Astronomy::formatDualTime($ss + $idx1 * $nightMuhDur, $sr, $tz, $dateStr),
        ];

        $wedCaution = ($wd === 3);
        $abhijit = array_merge(
            ['nameHi' => 'अभिजीत मुहूर्त'],
            $makeDayMuh(8),
            [
                'isAuspicious'     => !$wedCaution,
                'wednesdayCaution' => $wedCaution,
                'noteHi'           => $wedCaution
                    ? 'बुधवार को अभिजीत मुहूर्त में शुभ कार्यों से बचने की परंपरा है।'
                    : 'सर्वोत्तम शुभ मुहूर्त (15 दिन के मुहूर्तों में 8वां मुहूर्त)।',
            ]
        );

        $dushtMuhurta = [];
        foreach (Constants::DUSHT_DAY_INDICES[$wd] ?? [] as $idx1) {
            $dushtMuhurta[] = array_merge(['period' => 'day', 'index' => $idx1], $makeDayMuh($idx1));
        }
        foreach (Constants::DUSHT_NIGHT_INDICES[$wd] ?? [] as $idx1) {
            $dushtMuhurta[] = array_merge(['period' => 'night', 'index' => $idx1], $makeNightMuh($idx1));
        }
        $kantaka    = array_merge(['nameHi' => 'कंटक'], $makeDayMuh(Constants::KANTAKA_DAY_IDX[$wd]));
        $yamaghanta = array_merge(['nameHi' => 'यमघण्ट'], $makeDayMuh(Constants::YAMAGHANTA_DAY_IDX[$wd]));
        $kulika     = array_merge(['nameHi' => 'कुलिक'], $makeDayMuh(Constants::KULIKA_DAY_IDX[$wd]));
        $kalavela   = array_merge(['nameHi' => 'कालवेला / अर्द्धयाम'], $makeDayMuh(Constants::KALAVELA_DAY_IDX[$wd]));

        $doGhati = [];
        foreach (Constants::DAY_MUHURTAS as $i => $m) {
            $doGhati[] = array_merge([
                'number' => $i + 1,
                'period' => 'day',
                'nameHi' => $m['nameHi'],
                'ok'     => $m['ok'] && !($wd === 3 && $i === 7),
            ], $makeDayMuh($i + 1));
        }
        foreach (Constants::NIGHT_MUHURTAS as $i => $m) {
            $doGhati[] = array_merge([
                'number' => $i + 16,
                'period' => 'night',
                'nameHi' => $m['nameHi'],
                'ok'     => $m['ok'],
            ], $makeNightMuh($i + 1));
        }

        // Hora: Sunrise-to-Sunrise (24)
        $dayHoraDur   = $dayDur / 12.0;
        $nightHoraDur = $nightDur / 12.0;
        $startHoraIdx = Constants::WEEKDAY_HORA_START[$wd];
        $horaSunrise = [];
        for ($i = 0; $i < 24; $i++) {
            $hm = Constants::HORA_SEQUENCE[($startHoraIdx + $i) % 7];
            $isDay = $i < 12;
            $hS = $isDay ? ($sr + $i * $dayHoraDur) : ($ss + ($i - 12) * $nightHoraDur);
            $hE = $isDay ? ($sr + ($i + 1) * $dayHoraDur) : ($ss + ($i - 11) * $nightHoraDur);
            $horaSunrise[] = [
                'number'    => $i + 1,
                'period'    => $isDay ? 'day' : 'night',
                'lordHi'    => $hm['lordHi'],
                'lordEn'    => $hm['lordEn'],
                'quality'   => $hm['quality'],
                'purposeHi' => $hm['purposeHi'],
                'start'     => Astronomy::formatDualTime($hS, $sr, $tz, $dateStr),
                'end'       => Astronomy::formatDualTime($hE, $sr, $tz, $dateStr),
            ];
        }

        // Hora: Midnight-to-Midnight (24)
        $prevSr = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $midPrev, $mid0) ?? ($midPrev + 6.0 * 3600.0);
        $prevSs = Astronomy::findLocalRiseSet('Sun', $lat, $lon, -1, $midPrev, $mid0) ?? ($midPrev + 18.0 * 3600.0);
        $prevWd = Astronomy::getLocalWeekday($prevSr, $tz);
        $prevStartHora = Constants::WEEKDAY_HORA_START[$prevWd];
        $prevNightHoraDur = max(1.0, $sr - $prevSs) / 12.0;
        $midHourDur = ($mid1 - $mid0) / 24.0;

        $horaMidnight = [];
        for ($i = 0; $i < 24; $i++) {
            $hS = $mid0 + $i * $midHourDur;
            $hE = $hS + $midHourDur;
            $hMid = ($hS + $hE) / 2.0;
            if ($hMid < $sr) {
                $k = max(0, min(11, (int) floor(($hMid - $prevSs) / $prevNightHoraDur)));
                $hm = Constants::HORA_SEQUENCE[($prevStartHora + 12 + $k) % 7];
            } elseif ($hMid < $ss) {
                $k = max(0, min(11, (int) floor(($hMid - $sr) / $dayHoraDur)));
                $hm = Constants::HORA_SEQUENCE[($startHoraIdx + $k) % 7];
            } else {
                $k = max(0, min(11, (int) floor(($hMid - $ss) / $nightHoraDur)));
                $hm = Constants::HORA_SEQUENCE[($startHoraIdx + 12 + $k) % 7];
            }
            $horaMidnight[] = [
                'number'    => $i + 1,
                'period'    => ($hMid >= $sr && $hMid < $ss) ? 'day' : 'night',
                'lordHi'    => $hm['lordHi'],
                'lordEn'    => $hm['lordEn'],
                'quality'   => $hm['quality'],
                'purposeHi' => $hm['purposeHi'],
                'start'     => Astronomy::formatDualTime($hS, $sr, $tz, $dateStr),
                'end'       => Astronomy::formatDualTime($hE, $sr, $tz, $dateStr),
            ];
        }

        // Choghadiya (Day 8 & Night 8)
        $choghadiyaDay = [];
        foreach (Constants::DAY_CHOGHADIYA_ORDER[$wd] as $i => $key) {
            $cm = Constants::CHOGHADIYA_META[$key];
            $choghadiyaDay[] = [
                'number'    => $i + 1,
                'key'       => $key,
                'nameHi'    => $cm['nameHi'],
                'nameEn'    => $cm['nameEn'],
                'quality'   => $cm['quality'],
                'meaningHi' => $cm['meaningHi'],
                'start'     => Astronomy::formatDualTime($sr + $i * $octDur, $sr, $tz, $dateStr),
                'end'       => Astronomy::formatDualTime($sr + ($i + 1) * $octDur, $sr, $tz, $dateStr),
            ];
        }
        $nightOctDur = $nightDur / 8.0;
        $choghadiyaNight = [];
        foreach (Constants::NIGHT_CHOGHADIYA_ORDER[$wd] as $i => $key) {
            $cm = Constants::CHOGHADIYA_META[$key];
            $choghadiyaNight[] = [
                'number'    => $i + 1,
                'key'       => $key,
                'nameHi'    => $cm['nameHi'],
                'nameEn'    => $cm['nameEn'],
                'quality'   => $cm['quality'],
                'meaningHi' => $cm['meaningHi'],
                'start'     => Astronomy::formatDualTime($ss + $i * $nightOctDur, $sr, $tz, $dateStr),
                'end'       => Astronomy::formatDualTime($ss + ($i + 1) * $nightOctDur, $sr, $tz, $dateStr),
            ];
        }

        // Lagna transitions (sunrise to next sunrise)
        $lSegs = Astronomy::findAngleSegments($lagnaFn, 30.0, $sr, $nextSr, 300.0);
        $lagnaTransitions = [];
        foreach ($lSegs as $seg) {
            $lm = Constants::LAGNA_META[$seg['index']];
            $lagnaTransitions[] = [
                'rashiIndex' => $seg['index'],
                'rashiHi'    => $lm['rashiHi'],
                'rashiEn'    => $lm['rashiEn'],
                'nature'     => $lm['nature'],
                'swami'      => $lm['swami'],
                'tatva'      => $lm['tatva'],
                'start'      => Astronomy::formatDualTime($seg['start'], $sr, $tz, $dateStr),
                'end'        => Astronomy::formatDualTime($seg['end'], $sr, $tz, $dateStr),
            ];
        }
        $srLagnaDeg = $lagnaFn($sr);
        $srLagnaIdx = ((int) floor($srLagnaDeg / 30.0)) % 12;

        // 9 Planets (True Sidereal Longitudes + Retrograde)
        $bodies = [
            ['en' => 'Sun',     'hi' => 'सूर्य'],
            ['en' => 'Moon',    'hi' => 'चन्द्रमा'],
            ['en' => 'Mars',    'hi' => 'मंगल'],
            ['en' => 'Mercury', 'hi' => 'बुध'],
            ['en' => 'Jupiter', 'hi' => 'गुरु'],
            ['en' => 'Venus',   'hi' => 'शुक्र'],
            ['en' => 'Saturn',  'hi' => 'शनि'],
        ];
        $planets = [];
        foreach ($bodies as $b) {
            $sid   = Astronomy::getBodySiderealLon($b['en'], $sr);
            $speed = Astronomy::getBodySiderealSpeed($b['en'], $sr);
            $rIdx  = ((int) floor($sid / 30.0)) % 12;
            $degIn = fmod($sid, 30.0);
            $nIdx  = ((int) floor($sid / $nakStep)) % 27;
            $nPada = ((int) floor((($sid / $nakStep) - floor($sid / $nakStep)) * 4.0)) + 1;
            $planets[] = [
                'shortHi'           => Constants::PLANET_SHORTS[$b['en']],
                'planetHi'          => $b['hi'],
                'planetEn'          => $b['en'],
                'siderealLongitude' => round($sid, 4),
                'rashiIndex'        => $rIdx,
                'rashiHi'           => Constants::RASHI_HI[$rIdx],
                'rashiEn'           => Constants::RASHI_EN[$rIdx],
                'degreeInRashi'     => round($degIn, 4),
                'degreeStr'         => Astronomy::formatDegMinSec($degIn),
                'nakshatraHi'       => Constants::NAKSHATRA_HI[$nIdx],
                'pada'              => $nPada,
                'speedDegPerDay'    => round($speed, 4),
                'isRetrograde'      => ($speed < 0.0),
            ];
        }

        $rahuTrue  = Astronomy::getRahuSiderealLon($sr, true);
        $rahuMean  = Astronomy::norm360(Astronomy::getMeanRahuTropicalLon($sr) - $ayTrue);
        $rahuSpeed = Astronomy::getRahuSiderealSpeed($sr, true);
        foreach ([
            ['en' => 'Rahu', 'hi' => 'राहु', 'sid' => $rahuTrue, 'mean' => $rahuMean],
            ['en' => 'Ketu', 'hi' => 'केतु', 'sid' => Astronomy::norm360($rahuTrue + 180.0), 'mean' => Astronomy::norm360($rahuMean + 180.0)],
        ] as $node) {
            $rIdx  = ((int) floor($node['sid'] / 30.0)) % 12;
            $degIn = fmod($node['sid'], 30.0);
            $nIdx  = ((int) floor($node['sid'] / $nakStep)) % 27;
            $nPada = ((int) floor((($node['sid'] / $nakStep) - floor($node['sid'] / $nakStep)) * 4.0)) + 1;
            $planets[] = [
                'shortHi'               => Constants::PLANET_SHORTS[$node['en']],
                'planetHi'              => $node['hi'],
                'planetEn'              => $node['en'],
                'siderealLongitude'     => round($node['sid'], 4),
                'meanSiderealLongitude' => round($node['mean'], 4),
                'rashiIndex'            => $rIdx,
                'rashiHi'               => Constants::RASHI_HI[$rIdx],
                'rashiEn'               => Constants::RASHI_EN[$rIdx],
                'degreeInRashi'         => round($degIn, 4),
                'degreeStr'             => Astronomy::formatDegMinSec($degIn),
                'nakshatraHi'           => Constants::NAKSHATRA_HI[$nIdx],
                'pada'                  => $nPada,
                'speedDegPerDay'        => round($rahuSpeed, 4),
                'isRetrograde'          => ($rahuSpeed < 0.0),
            ];
        }

        // Tarabala & Chandrabala
        $activeNakIdx = $nakshatras[0]['index'];
        $tarabala = [];
        for ($b = 0; $b < 27; $b++) {
            $taraNum = (($activeNakIdx - $b + 27) % 9) + 1;
            if (in_array($taraNum, [2, 4, 6, 8, 9], true)) {
                $tarabala[] = [
                    'index'   => $b,
                    'nameHi'  => Constants::NAKSHATRA_HI[$b],
                    'nameEn'  => Constants::NAKSHATRA_EN[$b],
                    'taraNum' => $taraNum,
                ];
            }
        }
        $chandrabala = [];
        foreach ([1, 3, 6, 7, 10, 11] as $h) {
            $j = ($moonRashiIdx - ($h - 1) + 12) % 12;
            $chandrabala[] = [
                'rashiIndex'     => $j,
                'nameHi'         => Constants::RASHI_HI[$j],
                'nameEn'         => Constants::RASHI_EN[$j],
                'houseFromBirth' => $h,
            ];
        }

        // Festivals
        $festivals = self::detectFestivals(
            $tithis,
            $nakshatras,
            $wd,
            $samvat['amantIndex'],
            $samvat['purnimantIndex'],
            $samvat['isAdhikMaas'],
            $sunRashiIdx,
            $sunRashiNextIdx
        );

        // Dual times for summary & shareText
        $srDual   = Astronomy::formatDualTime($sr, $sr, $tz, $dateStr);
        $ssDual   = Astronomy::formatDualTime($ss, $sr, $tz, $dateStr);
        $mrDual   = $moonrise !== null ? Astronomy::formatDualTime($moonrise, $sr, $tz, $dateStr) : null;
        $msDual   = $moonset  !== null ? Astronomy::formatDualTime($moonset, $sr, $tz, $dateStr) : null;
        $noonDual = Astronomy::formatDualTime($sr + $dayDur / 2.0, $sr, $tz, $dateStr);
        $nowDual  = Astronomy::formatDualTime((float) time(), $sr, $tz, $dateStr);
        $utcOffset = (new DateTimeImmutable('@' . (int) round($sr)))->setTimezone(new DateTimeZone($tz))->format('P');
        $locDisplay = $locationName !== '' ? $locationName : sprintf('%.2f°N, %.2f°E', $lat, $lon);

        $dinKaal   = Astronomy::formatDuration($dayDur);
        $ratriKaal = Astronomy::formatDuration($nightDur);

        $dushtText = implode(', ', array_map(fn($d) => "{$d['start']['standard']} से {$d['end']['standard']}", $dushtMuhurta));
        $tithiText = implode(' | ', array_map(fn($t) => "{$t['fullNameHi']} ({$t['end']['label']} तक)", $tithis));
        $nakText   = implode(' | ', array_map(fn($n) => "{$n['nameHi']} चरण-{$n['pada']} ({$n['end']['label']} तक)", $nakshatras));
        $yogaText  = implode(' | ', array_map(fn($y) => "{$y['nameHi']} ({$y['end']['label']} तक)", $yogas));
        $karanText = implode(' | ', array_map(fn($k) => "{$k['nameHi']} ({$k['end']['label']} तक)", $karans));
        $festLine  = count($festivals) > 0 ? "\n🎉 व्रत/त्योहार: " . implode(', ', array_column($festivals, 'nameHi')) . "\n" : '';
        $wedNote   = $wedCaution ? ' (बुधवार वर्ज्य)' : '';
        $moonChangeText = $moonChanged ? " ({$moonRashiTill['label']} तक, बाद में {$moonRashiNext})" : '';
        $mrText = $mrDual !== null ? $mrDual['standard'] : 'नहीं';
        $msText = $msDual !== null ? $msDual['standard'] : 'नहीं';
        $taraNames = implode(', ', array_column($tarabala, 'nameHi'));
        $chandraNames = implode(', ', array_column($chandrabala, 'nameHi'));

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
                    'formatted'   => Astronomy::formatDegMinSec($ayTrue),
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
                'nextSunrise'       => Astronomy::formatDualTime($nextSr, $sr, $tz, $dateStr),
                'solarNoon'         => $noonDual,
                'dinKaal'           => $dinKaal,
                'ratriKaal'         => $ratriKaal,
                'suryaRashi'        => Constants::RASHI_HI[$sunRashiIdx],
                'suryaRashiEn'      => Constants::RASHI_EN[$sunRashiIdx],
                'suryaRashiIndex'   => $sunRashiIdx,
                'siderealLongitude' => round($sunSid, 4),
                'degreeStr'         => Astronomy::formatDegMinSec(fmod($sunSid, 30.0)),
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
                'degreeStr'             => Astronomy::formatDegMinSec(fmod($moonSid, 30.0)),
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
            'muhurat' => [
                'abhijit'      => $abhijit,
                'rahuKaal'     => $rahuKaal,
                'yamaganda'    => $yamaganda,
                'gulika'       => $gulika,
                'dushtMuhurta' => $dushtMuhurta,
                'kantaka'      => $kantaka,
                'yamaghanta'   => $yamaghanta,
                'kulika'       => $kulika,
                'kalavela'     => $kalavela,
                'dishaShool'   => [
                    'directionHi' => Constants::DISHA_SHOOL_HI[$wd],
                    'pariharHi'   => Constants::DISHA_SHOOL_PARIHAR_HI[$wd],
                ],
                'doGhati'      => $doGhati,
            ],
            'hora' => [
                'sunriseToSunrise'   => $horaSunrise,
                'midnightToMidnight' => $horaMidnight,
            ],
            'choghadiya' => [
                'day'   => $choghadiyaDay,
                'night' => $choghadiyaNight,
            ],
            'lagna' => [
                'currentLagnaRashi'   => Constants::LAGNA_META[$srLagnaIdx]['rashiHi'],
                'currentLagnaRashiEn' => Constants::LAGNA_META[$srLagnaIdx]['rashiEn'],
                'lagnaIndex'          => $srLagnaIdx,
                'sunriseDegree'       => round($srLagnaDeg, 4),
                'transitions'         => $lagnaTransitions,
            ],
            'planets'   => $planets,
            'bal'       => [
                'tarabala'    => $tarabala,
                'chandrabala' => $chandrabala,
            ],
            'festivals' => $festivals,
            'shareText' => $shareText,
        ];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public static function rahuWeek(string $dateStr, float $lat, float $lon, string $tz): array
    {
        $mid = Astronomy::getLocalMidnightUnix($dateStr, $tz);
        $wd  = Astronomy::getLocalWeekday($mid, $tz);
        $sunday = Astronomy::addDaysToDateStr($dateStr, -$wd);

        $rows = [];
        for ($i = 0; $i < 7; $i++) {
            $dStr = Astronomy::addDaysToDateStr($sunday, $i);
            $day = self::daily($dStr, $lat, $lon, $tz);
            $rows[] = [
                'date'      => $dStr,
                'weekday'   => $day['meta']['weekday'],
                'weekdayHi' => $day['meta']['weekdayHi'],
                'sunrise'   => $day['sun']['sunrise'],
                'sunset'    => $day['sun']['sunset'],
                'rahuKaal'  => $day['muhurat']['rahuKaal'],
                'yamaganda' => $day['muhurat']['yamaganda'],
                'gulika'    => $day['muhurat']['gulika'],
            ];
        }
        return $rows;
    }

    /**
     * Monthly Panchak scanner (Moon sidereal longitude 300° to 360°/0°).
     *
     * @return list<array<string,mixed>>
     */
    public static function panchak(string $yearMonth, float $lat, float $lon, string $tz): array
    {
        if (!preg_match('/^\d{4}-\d{2}$/', $yearMonth)) {
            throw new InvalidArgumentException("Invalid month format (expected YYYY-MM): {$yearMonth}");
        }
        [$y, $m] = array_map('intval', explode('-', $yearMonth));
        $nextY = $m === 12 ? $y + 1 : $y;
        $nextM = $m === 12 ? 1 : $m + 1;
        $first = sprintf('%04d-%02d-01', $y, $m);
        $nextFirst = sprintf('%04d-%02d-01', $nextY, $nextM);

        $monthStart = Astronomy::getLocalMidnightUnix($first, $tz);
        $monthEnd   = Astronomy::getLocalMidnightUnix($nextFirst, $tz);
        $scanStart  = $monthStart - 7 * 86400.0;
        $scanEnd    = $monthEnd + 7 * 86400.0;
        $step       = 3 * 3600.0;

        $moonFn = static fn(float $t): float => Astronomy::getMoonSiderealLon($t);
        $inPanchak = static fn(float $t): bool => $moonFn($t) >= 300.0;

        $intervals = [];
        $activeStart = $inPanchak($scanStart) ? $scanStart : null;
        $prevState = $inPanchak($scanStart);

        for ($t = $scanStart + $step; $t <= $scanEnd; $t += $step) {
            $curr = $inPanchak($t);
            if (!$prevState && $curr) {
                $activeStart = Astronomy::bisectAngleCrossing($moonFn, 300.0, $t - $step, $t, 1.0);
            } elseif ($prevState && !$curr && $activeStart !== null) {
                $endT = Astronomy::bisectAngleCrossing($moonFn, 0.0, $t - $step, $t, 1.0);
                $intervals[] = ['start' => $activeStart, 'end' => $endT];
                $activeStart = null;
            }
            $prevState = $curr;
        }

        $out = [];
        foreach ($intervals as $iv) {
            if ($iv['end'] <= $monthStart || $iv['start'] >= $monthEnd) {
                continue;
            }
            [$sSr, $sDate] = self::refSunrise($iv['start'], $lat, $lon, $tz);
            [$eSr, $eDate] = self::refSunrise($iv['end'], $lat, $lon, $tz);
            $sWd = Astronomy::getLocalWeekday($iv['start'], $tz);
            $eWd = Astronomy::getLocalWeekday($iv['end'], $tz);
            $pm = Constants::PANCHAK_BY_WEEKDAY[$sWd];
            $out[] = [
                'type'                  => $pm['typeHi'],
                'typeEn'                => $pm['typeEn'],
                'severity'              => $pm['severity'],
                'descriptionHi'         => $pm['descriptionHi'],
                'startDate'             => $sDate,
                'startWeekdayHi'        => Constants::WEEKDAY_HI[$sWd],
                'startWeekdayEn'        => Constants::WEEKDAY_EN[$sWd],
                'start'                 => Astronomy::formatDualTime($iv['start'], $sSr, $tz, $sDate),
                'endDate'               => $eDate,
                'endWeekdayHi'          => Constants::WEEKDAY_HI[$eWd],
                'endWeekdayEn'          => Constants::WEEKDAY_EN[$eWd],
                'end'                   => Astronomy::formatDualTime($iv['end'], $eSr, $tz, $sDate),
                'durationHours'         => round(($iv['end'] - $iv['start']) / 3600.0, 2),
                'startsInPreviousMonth' => $iv['start'] < $monthStart,
                'endsInNextMonth'       => $iv['end'] >= $monthEnd,
            ];
        }
        return $out;
    }

    /**
     * Monthly Bhadra (Vishti Karan) scanner.
     *
     * @return list<array<string,mixed>>
     */
    public static function bhadra(string $yearMonth, float $lat, float $lon, string $tz): array
    {
        if (!preg_match('/^\d{4}-\d{2}$/', $yearMonth)) {
            throw new InvalidArgumentException("Invalid month format (expected YYYY-MM): {$yearMonth}");
        }
        [$y, $m] = array_map('intval', explode('-', $yearMonth));
        $nextY = $m === 12 ? $y + 1 : $y;
        $nextM = $m === 12 ? 1 : $m + 1;
        $first = sprintf('%04d-%02d-01', $y, $m);
        $nextFirst = sprintf('%04d-%02d-01', $nextY, $nextM);

        $monthStart = Astronomy::getLocalMidnightUnix($first, $tz);
        $monthEnd   = Astronomy::getLocalMidnightUnix($nextFirst, $tz);
        $tithiFn = static fn(float $t): float => Astronomy::norm360(Astronomy::getMoonSiderealLon($t) - Astronomy::getSunSiderealLon($t));

        $segs = Astronomy::findAngleSegments($tithiFn, 6.0, $monthStart - 86400.0, $monthEnd + 86400.0, 3600.0);
        $out = [];
        foreach ($segs as $seg) {
            $km = Constants::getKaranFromNumber($seg['index'] + 1);
            if (!$km['isBhadra'] || $seg['end'] <= $monthStart || $seg['start'] >= $monthEnd) {
                continue;
            }
            [$sSr, $sDate] = self::refSunrise($seg['start'], $lat, $lon, $tz);
            [$eSr, $eDate] = self::refSunrise($seg['end'], $lat, $lon, $tz);
            $sWd = Astronomy::getLocalWeekday($seg['start'], $tz);
            $eWd = Astronomy::getLocalWeekday($seg['end'], $tz);
            $moonRashiIdx = ((int) floor(Astronomy::getMoonSiderealLon($seg['start']) / 30.0)) % 12;
            $tithiIdx = ((int) floor($tithiFn(($seg['start'] + $seg['end']) / 2.0) / 12.0)) % 30;
            $pakshaHi = $tithiIdx < 15 ? 'शुक्ल' : 'कृष्ण';
            $vaas = Constants::getBhadraVaas($moonRashiIdx);

            $out[] = [
                'date'          => $sDate,
                'weekdayHi'     => Constants::WEEKDAY_HI[$sWd],
                'weekdayEn'     => Constants::WEEKDAY_EN[$sWd],
                'endDate'       => $eDate,
                'endWeekdayHi'  => Constants::WEEKDAY_HI[$eWd],
                'karanNum'      => $seg['index'] + 1,
                'pakshaHi'      => $pakshaHi,
                'tithiHi'       => "{$pakshaHi} पक्ष " . Constants::TITHI_HI[$tithiIdx],
                'moonRashiHi'   => Constants::RASHI_HI[$moonRashiIdx],
                'moonRashiEn'   => Constants::RASHI_EN[$moonRashiIdx],
                'vaas'          => $vaas['vaasHi'],
                'vaasEn'        => $vaas['vaasEn'],
                'isAuspicious'  => $vaas['isAuspicious'],
                'noteHi'        => $vaas['noteHi'],
                'start'         => Astronomy::formatDualTime($seg['start'], $sSr, $tz, $sDate),
                'end'           => Astronomy::formatDualTime($seg['end'], $eSr, $tz, $sDate),
                'durationHours' => round(($seg['end'] - $seg['start']) / 3600.0, 2),
            ];
        }
        return $out;
    }

    /**
     * @return array{0:float, 1:string}
     */
    private static function refSunrise(float $eventUnix, float $lat, float $lon, string $tz): array
    {
        $localDate = Astronomy::getLocalDateStr($eventUnix, $tz);
        $m0 = Astronomy::getLocalMidnightUnix($localDate, $tz);
        $m1 = Astronomy::getLocalMidnightUnix(Astronomy::addDaysToDateStr($localDate, 1), $tz);
        $sr = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $m0, $m1) ?? ($m0 + 6.0 * 3600.0);
        return [$sr, $localDate];
    }

    /**
     * @return array<string,mixed>
     */
    private static function computeSamvatAndMaas(float $srUnix, float $sunSid, bool $isKrishnaFlag): array
    {
        $prevNM = Astronomy::findNearestNewMoonBefore($srUnix);
        $nextNM = Astronomy::findNextNewMoonAfter($prevNM + 2 * 86400.0);
        $rPrev = ((int) floor(Astronomy::getSunSiderealLon($prevNM) / 30.0)) % 12;
        $rNext = ((int) floor(Astronomy::getSunSiderealLon($nextNM) / 30.0)) % 12;

        $isAdhik = ($rPrev === $rNext);
        $amantIdx = ($rPrev + 1) % 12;
        $elong = Astronomy::norm360(Astronomy::getMoonSiderealLon($srUnix) - $sunSid);
        $isKrishna = $elong >= 180.0;
        $purnimantIdx = $isKrishna ? ($amantIdx + 1) % 12 : $amantIdx;

        $amantMaas = ($isAdhik ? 'अधिक ' : '') . Constants::MAAS_HI[$amantIdx];
        $purnimantMaas = ($isAdhik ? 'अधिक ' : '') . Constants::MAAS_HI[$purnimantIdx];

        $sunRashiIdx = ((int) floor($sunSid / 30.0)) % 12;
        $sauraMaas = Constants::RASHI_HI[$sunRashiIdx];
        $ayan = ($sunRashiIdx >= 9 || $sunRashiIdx <= 2) ? 'उत्तरायण' : 'दक्षिणायन';

        $rituMap = [
            0 => 'वसंत', 1 => 'वसंत', 2 => 'ग्रीष्म', 3 => 'ग्रीष्म',
            4 => 'वर्षा', 5 => 'वर्षा', 6 => 'शरद', 7 => 'शरद',
            8 => 'हेमंत', 9 => 'हेमंत', 10 => 'शिशिर', 11 => 'शिशिर',
        ];
        $ritu = $rituMap[$amantIdx] ?? 'शिशिर';

        $utcDt = new DateTimeImmutable('@' . (int) round($srUnix));
        $gYear = (int) $utcDt->format('Y');
        $gMonth = (int) $utcDt->format('n');
        $beforeNewYear = ($gMonth <= 3 || ($gMonth === 4 && $amantIdx >= 10));

        $shaka  = $gYear - 78 - ($beforeNewYear ? 1 : 0);
        $vikram = $gYear + 57 - ($beforeNewYear ? 1 : 0);
        $kali   = $gYear + 3101 - ($beforeNewYear ? 1 : 0);

        $shakaIdx  = (($shaka + 11) % 60 + 60) % 60;
        $vikramIdx = (($vikram + 9) % 60 + 60) % 60;

        return [
            'vikram'          => $vikram,
            'vikramSamvatsar' => Constants::SAMVATSARS_HI[$vikramIdx],
            'shaka'           => $shaka,
            'shakaSamvatsar'  => Constants::SAMVATSARS_HI[$shakaIdx],
            'kali'            => $kali,
            'ayan'            => $ayan,
            'ritu'            => $ritu,
            'purnimantMaas'   => $purnimantMaas,
            'amantMaas'       => $amantMaas,
            'sauraMaas'       => $sauraMaas,
            'isAdhikMaas'     => $isAdhik,
            'amantIndex'      => $amantIdx,
            'purnimantIndex'  => $purnimantIdx,
        ];
    }

    /**
     * @param list<array<string,mixed>> $tithis
     * @param list<array<string,mixed>> $nakshatras
     * @return list<array<string,string>>
     */
    private static function detectFestivals(
        array $tithis,
        array $nakshatras,
        int $wd,
        int $amantIdx,
        int $purnimantIdx,
        bool $isAdhik,
        int $sunRashiSr,
        int $sunRashiNext
    ): array {
        $tNums = array_map(static fn(array $t): int => (int) $t['tithiNum1To30'], $tithis);
        $nIdxs = array_map(static fn(array $n): int => (int) $n['index'], $nakshatras);
        $hasT = static fn(int $n): bool => in_array($n, $tNums, true);

        $out = [];
        $seen = [];
        $add = static function (string $nameHi, string $type, string $desc) use (&$out, &$seen): void {
            if (!isset($seen[$nameHi])) {
                $seen[$nameHi] = true;
                $out[] = ['nameHi' => $nameHi, 'type' => $type, 'descriptionHi' => $desc];
            }
        };

        if ($hasT(11)) $add('शुक्ल पक्ष एकादशी व्रत', 'vrata', 'भगवान श्रीहरि विष्णु को समर्पित एकादशी व्रत।');
        if ($hasT(26)) $add('कृष्ण पक्ष एकादशी व्रत', 'vrata', 'भगवान श्रीहरि विष्णु को समर्पित एकादशी व्रत।');
        if ($hasT(13) || $hasT(28)) {
            $pref = $wd === 1 ? 'सोम ' : ($wd === 2 ? 'भौम ' : ($wd === 6 ? 'शनि ' : ''));
            $add("{$pref}प्रदोष व्रत", 'vrata', 'भगवान शिव की आराधना हेतु प्रदोष काल में अत्यंत पुण्यदायी व्रत।');
        }
        if ($hasT(19)) $add('संकष्टी चतुर्थी', 'vrata', 'भगवान श्रीगणेश को समर्पित कृष्ण पक्ष चतुर्थी व्रत।');
        if ($hasT(4))  $add('विनायक चतुर्थी', 'vrata', 'भगवान श्रीगणेश की पूजा हेतु शुक्ल पक्ष चतुर्थी।');
        if ($hasT(29)) $add('मासिक शिवरात्रि', 'vrata', 'भगवान शिव को समर्पित कृष्ण चतुर्दशी व्रत।');
        if ($hasT(30)) {
            $pref = $wd === 1 ? 'सोमवती ' : ($wd === 6 ? 'शनि ' : '');
            $add("{$pref}अमावस्या", 'vrata', 'पितृ तर्पण, स्नान एवं दान हेतु पुण्य तिथि।');
        }
        if ($hasT(15)) $add('पूर्णिमा व्रत', 'vrata', 'सत्यनारायण पूजा, स्नान और दान हेतु शुभ पूर्णिमा तिथि।');
        if ($hasT(8))  $add('मासिक दुर्गाष्टमी', 'vrata', 'माँ दुर्गा की आराधना हेतु शुक्ल अष्टमी।');
        if ($hasT(23)) $add('कालाष्टमी', 'vrata', 'भगवान काल भैरव को समर्पित कृष्ण अष्टमी।');
        if ($hasT(6))  $add('स्कन्द षष्ठी', 'vrata', 'भगवान कार्तिकेय की आराधना।');

        if (in_array(7, $nIdxs, true)) {
            if ($wd === 0) $add('रवि पुष्य योग', 'auspicious', 'स्वर्ण, वाहन व नए कार्य प्रारंभ हेतु अत्यंत शुभ योग।');
            elseif ($wd === 4) $add('गुरु पुष्य योग', 'auspicious', 'समृद्धि, व्यापार व निवेश हेतु सर्वोत्तम शुभ योग।');
        }
        if (in_array(3, $nIdxs, true)) $add('रोहिणी व्रत', 'vrata', 'जैन परंपरा में विशेष रूप से पूज्य रोहिणी नक्षत्र व्रत।');

        if ($sunRashiSr !== $sunRashiNext) {
            $sn = Constants::RASHI_HI[$sunRashiNext];
            $sp = $sunRashiNext === 9 ? ' (मकर संक्रांति / उत्तरायण)' : ($sunRashiNext === 0 ? ' (मेष संक्रांति / वैशाखी)' : '');
            $add("{$sn} संक्रांति{$sp}", 'sankranti', "सूर्य का {$sn} राशि में प्रवेश; दान-पुण्य का विशेष महत्व।");
        }

        if (!$isAdhik) {
            if ($amantIdx === 0 && $hasT(1))      $add('चैत्र नवरात्रि प्रारंभ / गुड़ी पड़वा', 'festival', 'हिन्दू नववर्ष एवं वासंतिक नवरात्रि प्रारंभ।');
            if ($amantIdx === 0 && $hasT(9))      $add('राम नवमी', 'festival', 'मर्यादा पुरुषोत्तम श्रीराम प्राकट्योत्सव।');
            if ($amantIdx === 0 && $hasT(15))     $add('हनुमान जन्मोत्सव', 'festival', 'संकटमोचन श्रीहनुमान जी का प्राकट्योत्सव।');
            if ($amantIdx === 1 && $hasT(3))      $add('अक्षय तृतीया', 'festival', 'अक्षय पुण्य एवं अबूझ मुहूर्त।');
            if ($amantIdx === 4 && $hasT(15))     $add('रक्षा बंधन', 'festival', 'भाई-बहन के पावन स्नेह का महापर्व।');
            if ($purnimantIdx === 5 && $hasT(23)) $add('श्रीकृष्ण जन्माष्टमी', 'festival', 'भगवान श्रीकृष्ण का जन्मोत्सव।');
            if ($amantIdx === 5 && $hasT(4))      $add('गणेश चतुर्थी', 'festival', 'भगवान श्रीगणेश प्राकट्योत्सव।');
            if ($amantIdx === 6 && $hasT(1))      $add('शारदीय नवरात्रि प्रारंभ', 'festival', 'माँ जगदम्बा की नौ दिवसीय उपासना का प्रारंभ।');
            if ($amantIdx === 6 && $hasT(10))     $add('विजयादशमी (दशहरा)', 'festival', 'अधर्म पर धर्म की विजय का महापर्व।');
            if ($purnimantIdx === 7 && $hasT(28)) $add('धनतेरस (धनत्रयोदशी)', 'festival', 'भगवान धन्वंतरि एवं कुबेर पूजा।');
            if ($purnimantIdx === 7 && $hasT(30)) $add('दीपावली', 'festival', 'महालक्ष्मी पूजन एवं दीपों का महापर्व।');
            if ($purnimantIdx === 11 && $hasT(29))$add('महाशिवरात्रि', 'festival', 'भगवान शिव एवं माँ पार्वती के विवाह का महापर्व।');
            if ($amantIdx === 11 && $hasT(15))    $add('होलिका दहन', 'festival', 'भक्त प्रह्लाद की भक्ति और बुराई पर अच्छाई की विजय।');
        }

        return $out;
    }
}
