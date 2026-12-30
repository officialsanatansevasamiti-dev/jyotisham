<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Dual Time System & DST-Safe Timezone Engine (Pure PHP 8.1+)
 * Every timestamp returns BOTH:
 *  - standard : HH:MM:SS AM/PM + local ISO-8601 + nextDay flag
 *  - vedic    : GG घटी PP पल VV विपल elapsed since local sunrise
 *               (1 Ghati = 24 min, 1 Pal = 24 sec, 1 Vipal = 0.4 sec)
 */
final class TimeSystem
{
    public static function isValidTimezone(string $tz): bool
    {
        try {
            new DateTimeZone($tz);
            return true;
        } catch (\Throwable) {
            return false;
        }
    }

    public static function localMidnightUnix(string $dateStr, string $tz): float
    {
        $dt = new DateTimeImmutable($dateStr . ' 00:00:00', new DateTimeZone($tz));
        return (float) $dt->getTimestamp();
    }

    public static function addDays(string $dateStr, int $days): string
    {
        $dt = new DateTimeImmutable($dateStr . ' 12:00:00', new DateTimeZone('UTC'));
        $mod = $days >= 0 ? "+{$days} days" : "{$days} days";
        return $dt->modify($mod)->format('Y-m-d');
    }

    public static function localDateStr(float $unixSec, string $tz): string
    {
        return (new DateTimeImmutable('@' . (int) round($unixSec)))
            ->setTimezone(new DateTimeZone($tz))
            ->format('Y-m-d');
    }

    public static function localWeekday(float $unixSec, string $tz): int
    {
        // 0 = Sunday .. 6 = Saturday
        return (int) (new DateTimeImmutable('@' . (int) round($unixSec)))
            ->setTimezone(new DateTimeZone($tz))
            ->format('w');
    }

    public static function utcOffset(float $unixSec, string $tz): string
    {
        return (new DateTimeImmutable('@' . (int) round($unixSec)))
            ->setTimezone(new DateTimeZone($tz))
            ->format('P');
    }

    /**
     * @return array{vedic:string, vedicElapsed:string}
     */
    public static function formatVedic(int $elapsedSeconds): array
    {
        $isNeg = $elapsedSeconds < 0;
        $modSec = (($elapsedSeconds % 86400) + 86400) % 86400;
        $displaySec = $isNeg ? $modSec : $elapsedSeconds;

        $totalVipals = (int) floor($displaySec / 0.4);
        $ghatis = intdiv($totalVipals, 3600);
        $rem = $totalVipals % 3600;
        $pals = intdiv($rem, 60);
        $vipals = $rem % 60;

        $hh = intdiv($displaySec, 3600);
        $mm = intdiv($displaySec % 3600, 60);
        $ss = $displaySec % 60;

        return [
            'vedic'        => sprintf('%02d घटी %02d पल %02d विपल', $ghatis, $pals, $vipals),
            'vedicElapsed' => ($isNeg ? '-' : '') . sprintf('%02d:%02d:%02d', $hh, $mm, $ss),
        ];
    }

    /**
     * @return array{
     *   standard:string, iso:string, utcIso:string,
     *   vedic:string, vedicElapsed:string, elapsedSeconds:int,
     *   nextDay:bool, prevDay:bool, localDate:string, label:string
     * }
     */
    public static function dual(float $unixSec, float $sunriseUnix, string $tz, string $baseDateStr): array
    {
        $dt = (new DateTimeImmutable('@' . (int) round($unixSec)))->setTimezone(new DateTimeZone($tz));
        $standard = $dt->format('h:i:s A');
        $iso = $dt->format('c');
        $utcIso = gmdate('Y-m-d\TH:i:s\Z', (int) round($unixSec));
        $localDate = $dt->format('Y-m-d');
        $nextDay = $localDate > $baseDateStr;
        $prevDay = $localDate < $baseDateStr;

        $elapsedSeconds = (int) round($unixSec - $sunriseUnix);
        $vedicFmt = self::formatVedic($elapsedSeconds);
        $label = $nextDay ? "{$standard} (अगले दिन)" : ($prevDay ? "{$standard} (पिछले दिन)" : $standard);

        return [
            'standard'       => $standard,
            'iso'            => $iso,
            'utcIso'         => $utcIso,
            'vedic'          => $vedicFmt['vedic'],
            'vedicElapsed'   => $vedicFmt['vedicElapsed'],
            'elapsedSeconds' => $elapsedSeconds,
            'nextDay'        => $nextDay,
            'prevDay'        => $prevDay,
            'localDate'      => $localDate,
            'label'          => $label,
        ];
    }

    /**
     * @return array{standard:string, vedic:string}
     */
    public static function duration(float $durationSec): array
    {
        $totalSec = max(0, (int) round($durationSec));
        $h = intdiv($totalSec, 3600);
        $m = intdiv($totalSec % 3600, 60);
        $s = $totalSec % 60;
        $v = self::formatVedic($totalSec);
        return [
            'standard' => sprintf('%02d:%02d:%02d', $h, $m, $s),
            'vedic'    => $v['vedic'],
        ];
    }

    public static function dms(float $deg): string
    {
        $d = (int) floor($deg);
        $remM = ($deg - $d) * 60.0;
        $m = (int) floor($remM);
        $s = (int) round(($remM - $m) * 60.0);
        if ($s === 60) {
            $s = 0;
            $m++;
        }
        if ($m === 60) {
            $m = 0;
            $d++;
        }
        return sprintf("%d° %02d' %02d\"", $d, $m, $s);
    }
}
