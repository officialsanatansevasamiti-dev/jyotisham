<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

use DateTimeImmutable;
use InvalidArgumentException;

/**
 * Special Vedic Modules Engine (Pure PHP 8.1+)
 * Covers Samvat/Maas/Ritu/Ayan, Tarabala & Chandrabala, Vrata/Festivals,
 * Weekly Rahu Kaal, Monthly Panchak, and Monthly Bhadra (Vishti Karan) scanners.
 */
final class Special
{
    /**
     * Computes Vikram/Shaka/Kali Samvat, Samvatsar, Purnimant/Amant/Saura Maas,
     * Adhik Maas detection, Ayan, and Ritu.
     *
     * @return array<string,mixed>
     */
    public static function samvat(float $srUnix, float $sunSid): array
    {
        $prevNM = Astronomy::findNearestNewMoonBefore($srUnix);
        $nextNM = Astronomy::findNextNewMoonAfter($prevNM + 2 * 86400.0);
        $rPrev  = ((int) floor(Astronomy::getSunSiderealLon($prevNM) / 30.0)) % 12;
        $rNext  = ((int) floor(Astronomy::getSunSiderealLon($nextNM) / 30.0)) % 12;

        $isAdhik      = ($rPrev === $rNext);
        $amantIdx     = ($rPrev + 1) % 12;
        $elong        = Astronomy::norm360(Astronomy::getMoonSiderealLon($srUnix) - $sunSid);
        $isKrishna    = $elong >= 180.0;
        $purnimantIdx = $isKrishna ? ($amantIdx + 1) % 12 : $amantIdx;

        $amantMaas     = ($isAdhik ? 'अधिक ' : '') . Constants::MAAS_HI[$amantIdx];
        $purnimantMaas = ($isAdhik ? 'अधिक ' : '') . Constants::MAAS_HI[$purnimantIdx];

        $sunRashiIdx = ((int) floor($sunSid / 30.0)) % 12;
        $sauraMaas   = Constants::RASHI_HI[$sunRashiIdx];
        $ayan        = ($sunRashiIdx >= 9 || $sunRashiIdx <= 2) ? 'उत्तरायण' : 'दक्षिणायन';

        $rituMap = [
            0 => 'वसंत', 1 => 'वसंत', 2 => 'ग्रीष्म', 3 => 'ग्रीष्म',
            4 => 'वर्षा', 5 => 'वर्षा', 6 => 'शरद', 7 => 'शरद',
            8 => 'हेमंत', 9 => 'हेमंत', 10 => 'शिशिर', 11 => 'शिशिर',
        ];
        $ritu = $rituMap[$amantIdx] ?? 'शिशिर';

        $utcDt         = new DateTimeImmutable('@' . (int) round($srUnix));
        $gYear         = (int) $utcDt->format('Y');
        $gMonth        = (int) $utcDt->format('n');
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
     * Computes auspicious Tarabala birth nakshatras and Chandrabala birth rashis.
     *
     * @return array{
     *   tarabala:list<array{index:int, nameHi:string, nameEn:string, taraNum:int}>,
     *   chandrabala:list<array{rashiIndex:int, nameHi:string, nameEn:string, houseFromBirth:int}>
     * }
     */
    public static function bal(int $activeNakIdx, int $moonRashiIdx): array
    {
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

        return [
            'tarabala'    => $tarabala,
            'chandrabala' => $chandrabala,
        ];
    }

    /**
     * Detects Vrata, Festivals, Sankranti, and auspicious Nakshatra-Weekday yogas.
     *
     * @param list<array<string,mixed>> $tithis
     * @param list<array<string,mixed>> $nakshatras
     * @return list<array{nameHi:string, type:string, descriptionHi:string}>
     */
    public static function festivals(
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
        $hasT  = static fn(int $n): bool => in_array($n, $tNums, true);

        $out  = [];
        $seen = [];
        $add  = static function (string $nameHi, string $type, string $desc) use (&$out, &$seen): void {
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
            if ($amantIdx === 0 && $hasT(1))       $add('चैत्र नवरात्रि प्रारंभ / गुड़ी पड़वा', 'festival', 'हिन्दू नववर्ष एवं वासंतिक नवरात्रि प्रारंभ।');
            if ($amantIdx === 0 && $hasT(9))       $add('राम नवमी', 'festival', 'मर्यादा पुरुषोत्तम श्रीराम प्राकट्योत्सव।');
            if ($amantIdx === 0 && $hasT(15))      $add('हनुमान जन्मोत्सव', 'festival', 'संकटमोचन श्रीहनुमान जी का प्राकट्योत्सव।');
            if ($amantIdx === 1 && $hasT(3))       $add('अक्षय तृतीया', 'festival', 'अक्षय पुण्य एवं अबूझ मुहूर्त।');
            if ($amantIdx === 4 && $hasT(15))      $add('रक्षा बंधन', 'festival', 'भाई-बहन के पावन स्नेह का महापर्व।');
            if ($purnimantIdx === 5 && $hasT(23))  $add('श्रीकृष्ण जन्माष्टमी', 'festival', 'भगवान श्रीकृष्ण का जन्मोत्सव।');
            if ($amantIdx === 5 && $hasT(4))       $add('गणेश चतुर्थी', 'festival', 'भगवान श्रीगणेश प्राकट्योत्सव।');
            if ($amantIdx === 6 && $hasT(1))       $add('शारदीय नवरात्रि प्रारंभ', 'festival', 'माँ जगदम्बा की नौ दिवसीय उपासना का प्रारंभ।');
            if ($amantIdx === 6 && $hasT(10))      $add('विजयादशमी (दशहरा)', 'festival', 'अधर्म पर धर्म की विजय का महापर्व।');
            if ($purnimantIdx === 7 && $hasT(28))  $add('धनतेरस (धनत्रयोदशी)', 'festival', 'भगवान धन्वंतरि एवं कुबेर पूजा।');
            if ($purnimantIdx === 7 && $hasT(30))  $add('दीपावली', 'festival', 'महालक्ष्मी पूजन एवं दीपों का महापर्व।');
            if ($purnimantIdx === 11 && $hasT(29)) $add('महाशिवरात्रि', 'festival', 'भगवान शिव एवं माँ पार्वती के विवाह का महापर्व।');
            if ($amantIdx === 11 && $hasT(15))     $add('होलिका दहन', 'festival', 'भक्त प्रह्लाद की भक्ति और बुराई पर अच्छाई की विजय।');
        }

        return $out;
    }

    /**
     * Weekly Rahu Kaal, Yamaganda & Gulika scanner (Sunday–Saturday of the requested week).
     *
     * @return list<array<string,mixed>>
     */
    public static function rahuWeek(string $dateStr, float $lat, float $lon, string $tz): array
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateStr)) {
            throw new InvalidArgumentException("Invalid date format (expected YYYY-MM-DD): {$dateStr}");
        }
        if (!TimeSystem::isValidTimezone($tz)) {
            throw new InvalidArgumentException("Invalid IANA timezone: {$tz}");
        }

        $mid    = TimeSystem::localMidnightUnix($dateStr, $tz);
        $wd     = TimeSystem::localWeekday($mid, $tz);
        $sunday = TimeSystem::addDays($dateStr, -$wd);

        $rows = [];
        for ($i = 0; $i < 7; $i++) {
            $dStr = TimeSystem::addDays($sunday, $i);
            $day  = Panchang::daily($dStr, $lat, $lon, $tz);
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
        if (!TimeSystem::isValidTimezone($tz)) {
            throw new InvalidArgumentException("Invalid IANA timezone: {$tz}");
        }

        [$y, $m]   = array_map('intval', explode('-', $yearMonth));
        $nextY     = $m === 12 ? $y + 1 : $y;
        $nextM     = $m === 12 ? 1 : $m + 1;
        $first     = sprintf('%04d-%02d-01', $y, $m);
        $nextFirst = sprintf('%04d-%02d-01', $nextY, $nextM);

        $monthStart = TimeSystem::localMidnightUnix($first, $tz);
        $monthEnd   = TimeSystem::localMidnightUnix($nextFirst, $tz);
        $scanStart  = $monthStart - 7 * 86400.0;
        $scanEnd    = $monthEnd + 7 * 86400.0;
        $step       = 3 * 3600.0;

        $moonFn    = static fn(float $t): float => Astronomy::getMoonSiderealLon($t);
        $inPanchak = static fn(float $t): bool => $moonFn($t) >= 300.0;

        $intervals   = [];
        $activeStart = $inPanchak($scanStart) ? $scanStart : null;
        $prevState   = $inPanchak($scanStart);

        for ($t = $scanStart + $step; $t <= $scanEnd; $t += $step) {
            $curr = $inPanchak($t);
            if (!$prevState && $curr) {
                $activeStart = Astronomy::bisectAngleCrossing($moonFn, 300.0, $t - $step, $t, 1.0);
            } elseif ($prevState && !$curr && $activeStart !== null) {
                $endT        = Astronomy::bisectAngleCrossing($moonFn, 0.0, $t - $step, $t, 1.0);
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
            $sWd = TimeSystem::localWeekday($iv['start'], $tz);
            $eWd = TimeSystem::localWeekday($iv['end'], $tz);
            $pm  = Constants::PANCHAK_BY_WEEKDAY[$sWd];

            $out[] = [
                'type'                  => $pm['typeHi'],
                'typeEn'                => $pm['typeEn'],
                'severity'              => $pm['severity'],
                'descriptionHi'         => $pm['descriptionHi'],
                'startDate'             => $sDate,
                'startWeekdayHi'        => Constants::WEEKDAY_HI[$sWd],
                'startWeekdayEn'        => Constants::WEEKDAY_EN[$sWd],
                'start'                 => TimeSystem::dual($iv['start'], $sSr, $tz, $sDate),
                'endDate'               => $eDate,
                'endWeekdayHi'          => Constants::WEEKDAY_HI[$eWd],
                'endWeekdayEn'          => Constants::WEEKDAY_EN[$eWd],
                'end'                   => TimeSystem::dual($iv['end'], $eSr, $tz, $sDate),
                'durationHours'         => round(($iv['end'] - $iv['start']) / 3600.0, 2),
                'startsInPreviousMonth' => $iv['start'] < $monthStart,
                'endsInNextMonth'       => $iv['end'] >= $monthEnd,
            ];
        }
        return $out;
    }

    /**
     * Monthly Bhadra (Vishti Karan) scanner with Swarga / Patala / Mrityu Vaas classification.
     *
     * @return list<array<string,mixed>>
     */
    public static function bhadra(string $yearMonth, float $lat, float $lon, string $tz): array
    {
        if (!preg_match('/^\d{4}-\d{2}$/', $yearMonth)) {
            throw new InvalidArgumentException("Invalid month format (expected YYYY-MM): {$yearMonth}");
        }
        if (!TimeSystem::isValidTimezone($tz)) {
            throw new InvalidArgumentException("Invalid IANA timezone: {$tz}");
        }

        [$y, $m]   = array_map('intval', explode('-', $yearMonth));
        $nextY     = $m === 12 ? $y + 1 : $y;
        $nextM     = $m === 12 ? 1 : $m + 1;
        $first     = sprintf('%04d-%02d-01', $y, $m);
        $nextFirst = sprintf('%04d-%02d-01', $nextY, $nextM);

        $monthStart = TimeSystem::localMidnightUnix($first, $tz);
        $monthEnd   = TimeSystem::localMidnightUnix($nextFirst, $tz);
        $tithiFn    = static fn(float $t): float => Astronomy::norm360(Astronomy::getMoonSiderealLon($t) - Astronomy::getSunSiderealLon($t));

        $segs = Astronomy::findAngleSegments($tithiFn, 6.0, $monthStart - 86400.0, $monthEnd + 86400.0, 3600.0);
        $out  = [];
        foreach ($segs as $seg) {
            $km = Constants::getKaranFromNumber($seg['index'] + 1);
            if (!$km['isBhadra'] || $seg['end'] <= $monthStart || $seg['start'] >= $monthEnd) {
                continue;
            }
            [$sSr, $sDate] = self::refSunrise($seg['start'], $lat, $lon, $tz);
            [$eSr, $eDate] = self::refSunrise($seg['end'], $lat, $lon, $tz);
            $sWd           = TimeSystem::localWeekday($seg['start'], $tz);
            $eWd           = TimeSystem::localWeekday($seg['end'], $tz);
            $moonRashiIdx  = ((int) floor(Astronomy::getMoonSiderealLon($seg['start']) / 30.0)) % 12;
            $tithiIdx      = ((int) floor($tithiFn(($seg['start'] + $seg['end']) / 2.0) / 12.0)) % 30;
            $pakshaHi      = $tithiIdx < 15 ? 'शुक्ल' : 'कृष्ण';
            $vaas          = Constants::getBhadraVaas($moonRashiIdx);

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
                'start'         => TimeSystem::dual($seg['start'], $sSr, $tz, $sDate),
                'end'           => TimeSystem::dual($seg['end'], $eSr, $tz, $sDate),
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
        $localDate = TimeSystem::localDateStr($eventUnix, $tz);
        $m0        = TimeSystem::localMidnightUnix($localDate, $tz);
        $m1        = TimeSystem::localMidnightUnix(TimeSystem::addDays($localDate, 1), $tz);
        $sr        = Astronomy::findLocalRiseSet('Sun', $lat, $lon, 1, $m0, $m1) ?? ($m0 + 6.0 * 3600.0);
        return [$sr, $localDate];
    }
}
