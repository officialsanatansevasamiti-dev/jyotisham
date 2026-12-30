<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

/**
 * Sidereal Lagna (Ascendant) Transitions & 9-Graha Planetary Position Engine
 * Pure PHP 8.1+ (Drik Ganita — True Equinox of Date + Lahiri Chitrapaksha).
 */
final class Lagna
{
    /**
     * Computes all Sidereal Lagna transitions across the full sunrise-to-next-sunrise day.
     *
     * @return array{
     *   currentLagnaRashi:string,
     *   currentLagnaRashiEn:string,
     *   lagnaIndex:int,
     *   sunriseDegree:float,
     *   transitions:list<array<string,mixed>>
     * }
     */
    public static function transitions(
        float $sr,
        float $nextSr,
        float $lat,
        float $lon,
        string $tz,
        string $dateStr
    ): array {
        $lagnaFn = static fn(float $t): float => Astronomy::getSiderealLagnaLon($t, $lat, $lon);
        $segments = Astronomy::findAngleSegments($lagnaFn, 30.0, $sr, $nextSr, 300.0);

        $transitions = [];
        foreach ($segments as $seg) {
            $meta = Constants::LAGNA_META[$seg['index']];
            $transitions[] = [
                'rashiIndex' => $seg['index'],
                'rashiHi'    => $meta['rashiHi'],
                'rashiEn'    => $meta['rashiEn'],
                'nature'     => $meta['nature'],
                'swami'      => $meta['swami'],
                'tatva'      => $meta['tatva'],
                'start'      => TimeSystem::dual($seg['start'], $sr, $tz, $dateStr),
                'end'        => TimeSystem::dual($seg['end'], $sr, $tz, $dateStr),
            ];
        }

        $srLagnaDeg = $lagnaFn($sr);
        $srLagnaIdx = ((int) floor($srLagnaDeg / 30.0)) % 12;

        return [
            'currentLagnaRashi'   => Constants::LAGNA_META[$srLagnaIdx]['rashiHi'],
            'currentLagnaRashiEn' => Constants::LAGNA_META[$srLagnaIdx]['rashiEn'],
            'lagnaIndex'          => $srLagnaIdx,
            'sunriseDegree'       => round($srLagnaDeg, 4),
            'transitions'         => $transitions,
        ];
    }

    /**
     * Computes true sidereal longitudes, rashi, nakshatra, pada, daily speed, and retrograde flags
     * for all 9 Vedic Grahas (सू, चं, मं, बु, गु, शु, श, रा, के).
     *
     * @return list<array<string,mixed>>
     */
    public static function planets(float $sr, float $ayTrue): array
    {
        $nakStep = 360.0 / 27.0;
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
                'degreeStr'         => TimeSystem::dms($degIn),
                'nakshatraHi'       => Constants::NAKSHATRA_HI[$nIdx],
                'pada'              => $nPada,
                'speedDegPerDay'    => round($speed, 4),
                'isRetrograde'      => ($speed < 0.0),
            ];
        }

        // True & Mean Lunar Ascending/Descending Nodes (Rahu & Ketu)
        $rahuTrue  = Astronomy::getRahuSiderealLon($sr, true);
        $rahuMean  = Astronomy::norm360(Astronomy::getMeanRahuTropicalLon($sr) - $ayTrue);
        $rahuSpeed = Astronomy::getRahuSiderealSpeed($sr, true);

        $nodes = [
            ['en' => 'Rahu', 'hi' => 'राहु', 'sid' => $rahuTrue, 'mean' => $rahuMean],
            ['en' => 'Ketu', 'hi' => 'केतु', 'sid' => Astronomy::norm360($rahuTrue + 180.0), 'mean' => Astronomy::norm360($rahuMean + 180.0)],
        ];

        foreach ($nodes as $node) {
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
                'degreeStr'             => TimeSystem::dms($degIn),
                'nakshatraHi'           => Constants::NAKSHATRA_HI[$nIdx],
                'pada'                  => $nPada,
                'speedDegPerDay'        => round($rahuSpeed, 4),
                'isRetrograde'          => ($rahuSpeed < 0.0),
            ];
        }

        return $planets;
    }
}
