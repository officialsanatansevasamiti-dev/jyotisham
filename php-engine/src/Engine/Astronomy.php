<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Pure PHP 8.1+ High-Precision Astronomical Engine (Drik Ganita)
 *
 * Implements Meeus "Astronomical Algorithms" (2nd Ed.):
 *  - Ch. 7  : Exact Julian Day (UT & TT with Espenak/Meeus ΔT)
 *  - Ch. 12 : Greenwich Apparent Sidereal Time (GAST)
 *  - Ch. 22 : Nutation (Δψ, Δε) & Mean/True Obliquity of the Ecliptic
 *  - Ch. 25 : Apparent Geocentric Solar Longitude (aberration + nutation)
 *  - Ch. 31-33 : JPL/Standish Keplerian + Perturbation Planetary Ephemeris
 *  - Ch. 47 : ELP2000-82 Lunar Longitude (60-term Σl series) & True/Mean Lunar Node
 *  - Ch. 48 : Lunar Phase Angle & Illumination
 *  - Exact Sunrise/Sunset (zenith 90.8333° upper limb + atmospheric refraction)
 *  - Exact Moonrise/Moonset (horizontal parallax + refraction altitude search)
 *  - Dynamic Lahiri Chitrapaksha Ayanamsha (IAE / SE_SIDM_LAHIRI)
 *  - Bisection Root-Finder (< 1 second precision)
 *  - DST-Safe Dual Time Formatter (Standard Local Time + Vedic Ghati/Pal/Vipal)
 */
final class Astronomy
{
    private const D2R = 0.017453292519943295; // M_PI / 180
    private const R2D = 57.29577951308232;    // 180 / M_PI

    /**
     * Full 60 periodic longitude terms (D, M, M', F, coeff in 1e-6 deg) — Meeus Table 47.A
     */
    private const MOON_L_TERMS = [
        [0,  0,  1,  0, 6288774], [2,  0, -1,  0, 1274027], [2,  0,  0,  0,  658314],
        [0,  0,  2,  0,  213618], [0,  1,  0,  0, -185116], [0,  0,  0,  2, -114332],
        [2,  0, -2,  0,   58793], [2, -1, -1,  0,   57066], [2,  0,  1,  0,   53322],
        [2, -1,  0,  0,   45758], [0,  1, -1,  0,  -40923], [1,  0,  0,  0,  -34720],
        [0,  1,  1,  0,  -30383], [2,  0,  0, -2,   15327], [0,  0,  1,  2,  -12528],
        [0,  0,  1, -2,   10980], [4,  0, -1,  0,   10675], [0,  0,  3,  0,   10034],
        [4,  0, -2,  0,    8548], [2,  1, -1,  0,   -7888], [2,  1,  0,  0,   -6766],
        [1,  0, -1,  0,   -5163], [1,  1,  0,  0,    4987], [2, -1,  1,  0,    4036],
        [2,  0,  2,  0,    3994], [4,  0,  0,  0,    3861], [2,  0, -3,  0,    3665],
        [0,  1, -2,  0,   -2689], [2,  0, -1,  2,   -2602], [2, -1, -2,  0,    2390],
        [1,  0,  1,  0,   -2348], [2, -2,  0,  0,    2236], [0,  1,  2,  0,   -2120],
        [0,  2,  0,  0,   -2069], [2, -2, -1,  0,    2048], [2,  0,  1, -2,   -1773],
        [2,  0,  0,  2,   -1595], [4, -1, -1,  0,    1215], [0,  0,  2,  2,   -1110],
        [3,  0, -1,  0,    -892], [2,  1,  1,  0,    -810], [4, -1, -2,  0,     759],
        [0,  2, -1,  0,    -713], [2,  2, -1,  0,    -700], [2,  1, -2,  0,     691],
        [2, -1,  0, -2,     596], [4,  0,  1,  0,     549], [0,  0,  4,  0,     537],
        [4, -1,  0,  0,     520], [1,  0, -2,  0,    -487], [2,  1,  0, -2,    -399],
        [0,  0,  2, -2,    -381], [1,  1,  1,  0,     351], [3,  0, -2,  0,    -340],
        [4,  0, -3,  0,     330], [2, -1,  2,  0,     327], [0,  2,  1,  0,    -323],
        [1,  1, -1,  0,     299], [2,  0,  3,  0,     294],
    ];

    /**
     * JPL/Standish J2000.0 Keplerian Orbital Elements & Rates per Julian Century (1800–2050 AD)
     * [a0, aDot, e0, eDot, I0, IDot, L0, LDot, wBar0, wBarDot, omega0, omegaDot]
     */
    private const PLANET_ELEMENTS = [
        'Mercury' => [
            0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749,
            252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081,
        ],
        'Venus' => [
            0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890,
            181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418,
        ],
        'Earth' => [
            1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668,
            100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0.0, 0.0,
        ],
        'Mars' => [
            1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131,
            -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343,
        ],
        'Jupiter' => [
            5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714,
            34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106,
        ],
        'Saturn' => [
            9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609,
            49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794,
        ],
    ];

    public static function norm360(float $deg): float
    {
        $r = fmod($deg, 360.0);
        return $r < 0.0 ? $r + 360.0 : $r;
    }

    public static function norm180Diff(float $a, float $b): float
    {
        $d = fmod($a - $b, 360.0);
        if ($d > 180.0) {
            $d -= 360.0;
        }
        if ($d < -180.0) {
            $d += 360.0;
        }
        return $d;
    }

    public static function isValidTimezone(string $tz): bool
    {
        try {
            new DateTimeZone($tz);
            return true;
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Exact Julian Day (UT) from Unix timestamp (seconds, supports fractional seconds).
     */
    public static function unixToJdUT(float $unixSec): float
    {
        return 2440587.5 + ($unixSec / 86400.0);
    }

    public static function jdUTToUnix(float $jdUT): float
    {
        return ($jdUT - 2440587.5) * 86400.0;
    }

    /**
     * Approximate ΔT = TT - UT (seconds) using Espenak & Meeus polynomial for 2005–2050.
     */
    public static function deltaT(float $jdUT): float
    {
        $y = 2000.0 + ($jdUT - 2451545.0) / 365.2425;
        if ($y >= 2005.0 && $y <= 2050.0) {
            $t = $y - 2000.0;
            return 62.92 + 0.32217 * $t + 0.005589 * $t * $t;
        }
        if ($y >= 1986.0 && $y < 2005.0) {
            $t = $y - 2000.0;
            return 63.86 + 0.3345 * $t - 0.060374 * $t * $t + 0.0017275 * $t ** 3
                + 0.000651814 * $t ** 4 + 0.00002373599 * $t ** 5;
        }
        $t = ($y - 1820.0) / 100.0;
        return -20.0 + 32.0 * $t * $t;
    }

    public static function unixToJdTT(float $unixSec): float
    {
        $jdUT = self::unixToJdUT($unixSec);
        return $jdUT + self::deltaT($jdUT) / 86400.0;
    }

    /**
     * Nutation in longitude (dpsi, arcsec), obliquity (deps, arcsec),
     * mean obliquity (mobl, deg), and true obliquity (tobl, deg) — Meeus Ch. 22.
     *
     * @return array{dpsi:float, deps:float, mobl:float, tobl:float}
     */
    public static function nutationAndObliquity(float $jdTT): array
    {
        $T = ($jdTT - 2451545.0) / 36525.0;
        $omega = self::norm360(125.04452 - 1934.136261 * $T + 0.0020708 * $T * $T) * self::D2R;
        $L  = self::norm360(280.4665 + 36000.7698 * $T) * self::D2R;
        $Lp = self::norm360(218.3165 + 481267.8813 * $T) * self::D2R;

        $dpsi = -17.20 * sin($omega) - 1.32 * sin(2.0 * $L) - 0.23 * sin(2.0 * $Lp) + 0.21 * sin(2.0 * $omega);
        $deps =   9.20 * cos($omega) + 0.57 * cos(2.0 * $L) + 0.10 * cos(2.0 * $Lp) - 0.09 * cos(2.0 * $omega);

        $U = $T / 100.0;
        $mobl = 23.439291111 + (
            -4680.93 * $U - 1.55 * $U ** 2 + 1999.25 * $U ** 3 - 51.38 * $U ** 4
            - 249.67 * $U ** 5 - 39.05 * $U ** 6 + 7.12 * $U ** 7 + 27.87 * $U ** 8
        ) / 3600.0;

        return [
            'dpsi' => $dpsi,
            'deps' => $deps,
            'mobl' => $mobl,
            'tobl' => $mobl + $deps / 3600.0,
        ];
    }

    /**
     * Dynamic Lahiri Chitrapaksha Ayanamsha (True Equinox of Date).
     * J2000.0 base: 23° 51' 25.532" = 23.857092° (IAE / SE_SIDM_LAHIRI).
     */
    public static function getLahiriAyanamsha(float $unixSec, bool $includeNutation = true): float
    {
        $jdTT = self::unixToJdTT($unixSec);
        $T = ($jdTT - 2451545.0) / 36525.0;
        $precArcsec = 5029.0966 * $T + 1.11161 * $T * $T - 0.000113 * $T * $T * $T;
        $ay = 23.857092 + $precArcsec / 3600.0;
        if ($includeNutation) {
            $nut = self::nutationAndObliquity($jdTT);
            $ay += $nut['dpsi'] / 3600.0;
        }
        return $ay;
    }

    /**
     * Apparent geocentric tropical ecliptic longitude of the Sun (True Equinox of Date) — Meeus Ch. 25.
     */
    public static function getSunTropicalLon(float $unixSec): float
    {
        $jdTT = self::unixToJdTT($unixSec);
        $T = ($jdTT - 2451545.0) / 36525.0;

        $L0 = self::norm360(280.46646 + 36000.76983 * $T + 0.0003032 * $T * $T);
        $M  = self::norm360(357.52911 + 35999.05029 * $T - 0.0001537 * $T * $T) * self::D2R;

        $C = (1.914602 - 0.004817 * $T - 0.000014 * $T * $T) * sin($M)
           + (0.019993 - 0.000101 * $T) * sin(2.0 * $M)
           + 0.000289 * sin(3.0 * $M);

        $trueLon = $L0 + $C;
        $omega = self::norm360(125.04 - 1934.136 * $T) * self::D2R;
        // Aberration + nutation
        return self::norm360($trueLon - 0.00569 - 0.00478 * sin($omega));
    }

    public static function getSunSiderealLon(float $unixSec): float
    {
        return self::norm360(self::getSunTropicalLon($unixSec) - self::getLahiriAyanamsha($unixSec, true));
    }

    /**
     * Apparent geocentric tropical ecliptic longitude of the Moon (True Equinox of Date)
     * Full 60-term ELP2000-82 Σl series — Meeus Ch. 47.
     */
    public static function getMoonTropicalLon(float $unixSec): float
    {
        $jdTT = self::unixToJdTT($unixSec);
        $T = ($jdTT - 2451545.0) / 36525.0;
        $T2 = $T * $T;
        $T3 = $T2 * $T;
        $T4 = $T3 * $T;

        $Lp = self::norm360(218.3164477 + 481267.88123421 * $T - 0.0015786 * $T2 + $T3 / 538841.0 - $T4 / 65194000.0);
        $D  = self::norm360(297.8501921 + 445267.1114034 * $T - 0.0018819 * $T2 + $T3 / 545868.0 - $T4 / 113065000.0);
        $M  = self::norm360(357.5291092 + 35999.0502909 * $T - 0.0001536 * $T2 + $T3 / 24490000.0);
        $Mp = self::norm360(134.9633964 + 477198.8675055 * $T + 0.0087414 * $T2 + $T3 / 69699.0 - $T4 / 14712000.0);
        $F  = self::norm360(93.2720950  + 483202.0175233 * $T - 0.0036539 * $T2 - $T3 / 3526000.0 + $T4 / 863310000.0);

        $A1 = self::norm360(119.75 + 131.849 * $T);
        $A2 = self::norm360(53.09 + 479264.290 * $T);
        $E  = 1.0 - 0.002516 * $T - 0.0000074 * $T2;
        $E2 = $E * $E;

        $sumL = 0.0;
        foreach (self::MOON_L_TERMS as [$cD, $cM, $cMp, $cF, $coeff]) {
            $arg = ($cD * $D + $cM * $M + $cMp * $Mp + $cF * $F) * self::D2R;
            $absM = abs($cM);
            $factor = $absM === 1 ? $E : ($absM === 2 ? $E2 : 1.0);
            $sumL += $coeff * $factor * sin($arg);
        }

        // Additive Venus, Jupiter & flattening perturbations
        $sumL += 3958.0 * sin($A1 * self::D2R)
               + 1962.0 * sin(($Lp - $F) * self::D2R)
               + 318.0  * sin($A2 * self::D2R);

        $meanLon = $Lp + $sumL / 1000000.0;
        $nut = self::nutationAndObliquity($jdTT);
        return self::norm360($meanLon + $nut['dpsi'] / 3600.0);
    }

    public static function getMoonSiderealLon(float $unixSec): float
    {
        return self::norm360(self::getMoonTropicalLon($unixSec) - self::getLahiriAyanamsha($unixSec, true));
    }

    /**
     * Lunar illumination fraction (0..1) and phase angle (deg) — Meeus Ch. 48.
     *
     * @return array{fraction:float, phaseAngle:float, elongation:float}
     */
    public static function getMoonIllumination(float $unixSec): array
    {
        $sunLon  = self::getSunTropicalLon($unixSec);
        $moonLon = self::getMoonTropicalLon($unixSec);
        $elong = self::norm360($moonLon - $sunLon);
        $psi = acos(max(-1.0, min(1.0, cos($elong * self::D2R))));
        // Geocentric phase angle approximation (accurate to ~0.3°)
        $iDeg = 180.0 - ($psi * self::R2D) - 0.1468 * sin($psi);
        $k = (1.0 + cos($iDeg * self::D2R)) / 2.0;
        return [
            'fraction'   => max(0.0, min(1.0, $k)),
            'phaseAngle' => max(0.0, min(180.0, $iDeg)),
            'elongation' => $elong,
        ];
    }

    /**
     * Mean Lunar Ascending Node (Rahu) — Meeus Ch. 47 Eq. 47.7 (True Equinox of Date).
     */
    public static function getMeanRahuTropicalLon(float $unixSec): float
    {
        $jdTT = self::unixToJdTT($unixSec);
        $T = ($jdTT - 2451545.0) / 36525.0;
        return self::norm360(
            125.0445479 - 1934.1362891 * $T + 0.0020754 * $T * $T
            + ($T ** 3) / 467441.0 - ($T ** 4) / 60616000.0
        );
    }

    /**
     * True Lunar Ascending Node (Rahu) — Meeus Ch. 47 periodic perturbation terms.
     */
    public static function getTrueRahuTropicalLon(float $unixSec): float
    {
        $jdTT = self::unixToJdTT($unixSec);
        $T = ($jdTT - 2451545.0) / 36525.0;
        $omega = self::getMeanRahuTropicalLon($unixSec);
        $D  = self::norm360(297.8501921 + 445267.1114034 * $T - 0.0018819 * $T * $T) * self::D2R;
        $M  = self::norm360(357.5291092 + 35999.0502909 * $T - 0.0001536 * $T * $T) * self::D2R;
        $Mp = self::norm360(134.9633964 + 477198.8675055 * $T + 0.0087414 * $T * $T) * self::D2R;
        $F  = self::norm360(93.2720950  + 483202.0175233 * $T - 0.0036539 * $T * $T) * self::D2R;

        $corr = -1.4979 * sin(2.0 * ($D - $F))
              - 0.1500 * sin($M)
              - 0.1226 * sin(2.0 * $D)
              + 0.1176 * sin(2.0 * $F)
              - 0.0801 * sin(2.0 * ($Mp - $F));

        return self::norm360($omega + $corr);
    }

    public static function getRahuSiderealLon(float $unixSec, bool $useTrueNode = true): float
    {
        $trop = $useTrueNode ? self::getTrueRahuTropicalLon($unixSec) : self::getMeanRahuTropicalLon($unixSec);
        return self::norm360($trop - self::getLahiriAyanamsha($unixSec, true));
    }

    /**
     * Heliocentric J2000 ecliptic rectangular coordinates [x, y, z] in AU for planet.
     * Uses JPL/Standish elements + Newton-Raphson Kepler solver.
     *
     * @return array{0:float, 1:float, 2:float}
     */
    private static function heliocentricJ2000(string $body, float $jdTT): array
    {
        $el = self::PLANET_ELEMENTS[$body];
        $T = ($jdTT - 2451545.0) / 36525.0;

        $a     = $el[0] + $el[1] * $T;
        $e     = $el[2] + $el[3] * $T;
        $I     = ($el[4] + $el[5] * $T) * self::D2R;
        $L     = self::norm360($el[6] + $el[7] * $T);
        $wBar  = self::norm360($el[8] + $el[9] * $T);
        $omega = self::norm360($el[10] + $el[11] * $T) * self::D2R;
        $w     = self::norm360($wBar - ($el[10] + $el[11] * $T)) * self::D2R;

        $M = self::norm360($L - $wBar);
        // Great inequality perturbation term for Jupiter & Saturn (Meeus / Standish)
        if ($body === 'Jupiter') {
            $M += -0.332 * sin(self::norm360(2.0 * ($el[6] + $el[7] * $T) - 5.0 * (49.954 + 1222.494 * $T)) * self::D2R);
        } elseif ($body === 'Saturn') {
            $M += 0.812 * sin(self::norm360(2.0 * (34.396 + 3034.746 * $T) - 5.0 * $L) * self::D2R);
        }
        $Mrad = ($M > 180.0 ? $M - 360.0 : $M) * self::D2R;

        // Solve Kepler's equation E - e*sin(E) = M via Newton-Raphson
        $E = $Mrad + $e * sin($Mrad);
        for ($i = 0; $i < 8; $i++) {
            $dE = ($E - $e * sin($E) - $Mrad) / (1.0 - $e * cos($E));
            $E -= $dE;
            if (abs($dE) < 1e-11) {
                break;
            }
        }

        $xp = $a * (cos($E) - $e);
        $yp = $a * sqrt(1.0 - $e * $e) * sin($E);

        $cosW = cos($w);
        $sinW = sin($w);
        $cosO = cos($omega);
        $sinO = sin($omega);
        $cosI = cos($I);
        $sinI = sin($I);

        $x = ($cosW * $cosO - $sinW * $sinO * $cosI) * $xp + (-$sinW * $cosO - $cosW * $sinO * $cosI) * $yp;
        $y = ($cosW * $sinO + $sinW * $cosO * $cosI) * $xp + (-$sinW * $sinO + $cosW * $cosO * $cosI) * $yp;
        $z = ($sinW * $sinI) * $xp + ($cosW * $sinI) * $yp;

        return [$x, $y, $z];
    }

    /**
     * Apparent geocentric tropical ecliptic longitude (True Equinox of Date) for any planet
     * including light-time correction, annual aberration approximation, precession & nutation.
     */
    public static function getBodyTropicalLon(string $body, float $unixSec): float
    {
        if ($body === 'Sun') {
            return self::getSunTropicalLon($unixSec);
        }
        if ($body === 'Moon') {
            return self::getMoonTropicalLon($unixSec);
        }

        $jdTT = self::unixToJdTT($unixSec);
        [$ex, $ey, $ez] = self::heliocentricJ2000('Earth', $jdTT);
        [$px, $py, $pz] = self::heliocentricJ2000($body, $jdTT);

        // One light-time iteration (tau = distance in AU * 0.0057755183 days/AU)
        $dx = $px - $ex;
        $dy = $py - $ey;
        $dz = $pz - $ez;
        $dist = sqrt($dx * $dx + $dy * $dy + $dz * $dz);
        $tau = 0.0057755183 * $dist;
        [$px, $py, $pz] = self::heliocentricJ2000($body, $jdTT - $tau);

        $gx = $px - $ex;
        $gy = $py - $ey;
        $lonJ2000 = self::norm360(atan2($gy, $gx) * self::R2D);

        // Precess from J2000.0 to Mean Equinox of Date + nutation
        $T = ($jdTT - 2451545.0) / 36525.0;
        $prec = (5029.0966 * $T + 1.11161 * $T * $T - 0.000113 * $T * $T * $T) / 3600.0;
        $nut = self::nutationAndObliquity($jdTT);

        // Annual aberration (~20.4955" * cos(SunLon - PlanetLon))
        $sunTrop = self::getSunTropicalLon($unixSec);
        $tropDate = $lonJ2000 + $prec + $nut['dpsi'] / 3600.0;
        $aberr = -(20.4955 / 3600.0) * cos(($sunTrop - $tropDate) * self::D2R);

        return self::norm360($tropDate + $aberr);
    }

    public static function getBodySiderealLon(string $body, float $unixSec): float
    {
        return self::norm360(self::getBodyTropicalLon($body, $unixSec) - self::getLahiriAyanamsha($unixSec, true));
    }

    /**
     * Exact instantaneous sidereal speed (deg/day) to detect retrograde motion.
     */
    public static function getBodySiderealSpeed(string $body, float $unixSec): float
    {
        $halfStep = 1800.0; // ±30 min = 1 hour total span
        $l1 = self::getBodySiderealLon($body, $unixSec - $halfStep);
        $l2 = self::getBodySiderealLon($body, $unixSec + $halfStep);
        return self::norm180Diff($l2, $l1) * 24.0;
    }

    public static function getRahuSiderealSpeed(float $unixSec, bool $useTrueNode = true): float
    {
        $halfStep = 3600.0; // ±1 hour
        $l1 = self::getRahuSiderealLon($unixSec - $halfStep, $useTrueNode);
        $l2 = self::getRahuSiderealLon($unixSec + $halfStep, $useTrueNode);
        return self::norm180Diff($l2, $l1) * 12.0;
    }

    /**
     * Greenwich Apparent Sidereal Time (hours) — Meeus Ch. 12 Eq. 12.4.
     */
    public static function getGASTHours(float $unixSec): float
    {
        $jdUT = self::unixToJdUT($unixSec);
        $jdTT = $jdUT + self::deltaT($jdUT) / 86400.0;
        $T = ($jdUT - 2451545.0) / 36525.0;
        $gmstDeg = self::norm360(
            280.46061837 + 360.98564736629 * ($jdUT - 2451545.0)
            + 0.000387933 * $T * $T - ($T ** 3) / 38710000.0
        );
        $nut = self::nutationAndObliquity($jdTT);
        $eqEquinoxDeg = ($nut['dpsi'] / 3600.0) * cos($nut['tobl'] * self::D2R);
        return self::norm360($gmstDeg + $eqEquinoxDeg) / 15.0;
    }

    /**
     * Exact Sidereal Lagna (Eastern Horizon Ascendant) in degrees (0–360°).
     */
    public static function getSiderealLagnaLon(float $unixSec, float $latDeg, float $lonDeg): float
    {
        $gast = self::getGASTHours($unixSec);
        $lastDeg = self::norm360($gast * 15.0 + $lonDeg);
        $theta = $lastDeg * self::D2R;
        $jdTT = self::unixToJdTT($unixSec);
        $eps = self::nutationAndObliquity($jdTT)['tobl'] * self::D2R;
        $clampedLat = max(-66.4, min(66.4, $latDeg));
        $phi = $clampedLat * self::D2R;

        $y = cos($theta);
        $x = -(sin($theta) * cos($eps) + tan($phi) * sin($eps));
        $tropAsc = self::norm360(atan2($y, $x) * self::R2D);
        return self::norm360($tropAsc - self::getLahiriAyanamsha($unixSec, true));
    }

    /**
     * Equatorial coordinates (RA in deg, Dec in deg) from ecliptic longitude & latitude.
     *
     * @return array{ra:float, dec:float}
     */
    private static function eclipticToEquatorial(float $lonDeg, float $latDeg, float $toblDeg): array
    {
        $l = $lonDeg * self::D2R;
        $b = $latDeg * self::D2R;
        $e = $toblDeg * self::D2R;
        $ra = self::norm360(atan2(sin($l) * cos($e) - tan($b) * sin($e), cos($l)) * self::R2D);
        $sinDec = max(-1.0, min(1.0, sin($b) * cos($e) + cos($b) * sin($e) * sin($l)));
        $dec = asin($sinDec) * self::R2D;
        return ['ra' => $ra, 'dec' => $dec];
    }

    /**
     * Topocentric/Geocentric altitude of Sun or Moon (degrees).
     */
    private static function bodyAltitude(string $body, float $unixSec, float $latDeg, float $lonDeg): float
    {
        $jdTT = self::unixToJdTT($unixSec);
        $tobl = self::nutationAndObliquity($jdTT)['tobl'];
        if ($body === 'Sun') {
            $lon = self::getSunTropicalLon($unixSec);
            $lat = 0.0;
        } else {
            $lon = self::getMoonTropicalLon($unixSec);
            // Approximate lunar ecliptic latitude (Meeus Ch. 47 leading terms, accuracy ~0.1°)
            $T = ($jdTT - 2451545.0) / 36525.0;
            $F  = self::norm360(93.2720950  + 483202.0175233 * $T) * self::D2R;
            $Mp = self::norm360(134.9633964 + 477198.8675055 * $T) * self::D2R;
            $D  = self::norm360(297.8501921 + 445267.1114034 * $T) * self::D2R;
            $lat = 5.128 * sin($F) + 0.281 * sin($Mp + $F) + 0.278 * sin($Mp - $F) + 0.173 * sin(2.0 * $D - $F);
        }

        $eq = self::eclipticToEquatorial($lon, $lat, $tobl);
        $lastDeg = self::norm360(self::getGASTHours($unixSec) * 15.0 + $lonDeg);
        $H = self::norm180Diff($lastDeg, $eq['ra']) * self::D2R;
        $phi = $latDeg * self::D2R;
        $dec = $eq['dec'] * self::D2R;
        $sinAlt = max(-1.0, min(1.0, sin($phi) * sin($dec) + cos($phi) * cos($dec) * cos($H)));
        return asin($sinAlt) * self::R2D;
    }

    /**
     * Exact local Sunrise, Sunset, Moonrise, or Moonset inside `[midStartUnix, midEndUnix)`.
     *  - Sun target altitude : -0.8333° (upper limb + standard atmospheric refraction)
     *  - Moon target altitude: +0.125°  (parallax ~0.95° minus refraction 0.57° minus semidiameter 0.26°)
     *
     * @param int $direction +1 for rise, -1 for set
     */
    public static function findLocalRiseSet(
        string $body,
        float $latDeg,
        float $lonDeg,
        int $direction,
        float $midStartUnix,
        float $midEndUnix
    ): ?float {
        $targetAlt = $body === 'Sun' ? -0.833333 : 0.125;
        $step = $body === 'Sun' ? 600.0 : 900.0; // 10-min / 15-min bracket scan

        $prevT = $midStartUnix;
        $prevDiff = self::bodyAltitude($body, $prevT, $latDeg, $lonDeg) - $targetAlt;

        for ($t = $midStartUnix + $step; $t <= $midEndUnix + $step; $t += $step) {
            $currT = min($t, $midEndUnix);
            $currDiff = self::bodyAltitude($body, $currT, $latDeg, $lonDeg) - $targetAlt;

            $crossed = ($direction === 1 && $prevDiff < 0.0 && $currDiff >= 0.0)
                    || ($direction === -1 && $prevDiff >= 0.0 && $currDiff < 0.0);

            if ($crossed) {
                $lo = $prevT;
                $hi = $currT;
                $dLo = $prevDiff;
                while ($hi - $lo > 0.5) {
                    $mid = ($lo + $hi) / 2.0;
                    $dMid = self::bodyAltitude($body, $mid, $latDeg, $lonDeg) - $targetAlt;
                    if (($dLo < 0.0 && $dMid < 0.0) || ($dLo >= 0.0 && $dMid >= 0.0)) {
                        $lo = $mid;
                        $dLo = $dMid;
                    } else {
                        $hi = $mid;
                    }
                }
                return ($lo + $hi) / 2.0;
            }

            $prevT = $currT;
            $prevDiff = $currDiff;
            if ($currT >= $midEndUnix) {
                break;
            }
        }
        return null;
    }

    /**
     * Bisection root-finder for angular crossing inside `[tStart, tEnd]` (< 1s accuracy).
     *
     * @param callable(float):float $fn
     */
    public static function bisectAngleCrossing(
        callable $fn,
        float $targetDeg,
        float $tStart,
        float $tEnd,
        float $precisionSec = 1.0
    ): float {
        $lo = $tStart;
        $hi = $tEnd;
        $dLo0 = self::norm180Diff($fn($lo), $targetDeg);

        while ($hi - $lo > $precisionSec) {
            $mid = ($lo + $hi) / 2.0;
            $dMid = self::norm180Diff($fn($mid), $targetDeg);
            if (($dLo0 <= 0.0 && $dMid <= 0.0) || ($dLo0 > 0.0 && $dMid > 0.0)) {
                $lo = $mid;
            } else {
                $hi = $mid;
            }
        }
        return ($lo + $hi) / 2.0;
    }

    /**
     * Finds all angular segment transitions across `[windowStart, windowEnd]`.
     *
     * @param callable(float):float $fn
     * @return list<array{index:int, start:float, end:float, clippedStart:bool, clippedEnd:bool}>
     */
    public static function findAngleSegments(
        callable $fn,
        float $stepDeg,
        float $windowStart,
        float $windowEnd,
        float $sampleStepSec = 900.0
    ): array {
        $numSteps = (int) round(360.0 / $stepDeg);
        $segIndex = static fn(float $t): int => ((int) floor(self::norm360($fn($t)) / $stepDeg)) % $numSteps;

        $boundaries = [];
        $prevT = $windowStart;
        $prevIdx = $segIndex($prevT);

        for ($t = $windowStart + $sampleStepSec; $t <= $windowEnd + $sampleStepSec; $t += $sampleStepSec) {
            $currT = min($t, $windowEnd);
            $currIdx = $segIndex($currT);
            if ($currIdx !== $prevIdx) {
                $targetAngle = self::norm360($currIdx * $stepDeg);
                $cross = self::bisectAngleCrossing($fn, $targetAngle, $prevT, $currT, 1.0);
                $boundaries[] = ['time' => $cross, 'newIndex' => $currIdx];
                $prevIdx = $currIdx;
            }
            $prevT = $currT;
            if ($currT >= $windowEnd) {
                break;
            }
        }

        $results = [];
        $segStart = $windowStart;
        $activeIdx = $segIndex($windowStart);
        $clippedStart = true;

        foreach ($boundaries as $b) {
            $results[] = [
                'index'        => $activeIdx,
                'start'        => $segStart,
                'end'          => $b['time'],
                'clippedStart' => $clippedStart,
                'clippedEnd'   => false,
            ];
            $segStart = $b['time'];
            $activeIdx = $b['newIndex'];
            $clippedStart = false;
        }

        $results[] = [
            'index'        => $activeIdx,
            'start'        => $segStart,
            'end'          => $windowEnd,
            'clippedStart' => $clippedStart,
            'clippedEnd'   => true,
        ];

        return $results;
    }

    /**
     * @param callable(float):float $fn
     */
    public static function findSegmentStartBefore(
        callable $fn,
        float $stepDeg,
        float $windowStart,
        float $maxLookbackSec = 108000.0,
        float $sampleStepSec = 1200.0
    ): float {
        $numSteps = (int) round(360.0 / $stepDeg);
        $segIndex = static fn(float $t): int => ((int) floor(self::norm360($fn($t)) / $stepDeg)) % $numSteps;
        $activeIdx = $segIndex($windowStart);
        $targetAngle = self::norm360($activeIdx * $stepDeg);

        $curr = $windowStart;
        $minT = $windowStart - $maxLookbackSec;
        while ($curr > $minT) {
            $prev = max($minT, $curr - $sampleStepSec);
            if ($segIndex($prev) !== $activeIdx) {
                return self::bisectAngleCrossing($fn, $targetAngle, $prev, $curr, 1.0);
            }
            $curr = $prev;
        }
        return $minT;
    }

    /**
     * @param callable(float):float $fn
     */
    public static function findSegmentEndAfter(
        callable $fn,
        float $stepDeg,
        float $windowEnd,
        float $maxLookaheadSec = 108000.0,
        float $sampleStepSec = 1200.0
    ): float {
        $numSteps = (int) round(360.0 / $stepDeg);
        $segIndex = static fn(float $t): int => ((int) floor(self::norm360($fn($t)) / $stepDeg)) % $numSteps;
        $activeIdx = $segIndex($windowEnd);
        $targetAngle = self::norm360((($activeIdx + 1) % $numSteps) * $stepDeg);

        $curr = $windowEnd;
        $maxT = $windowEnd + $maxLookaheadSec;
        while ($curr < $maxT) {
            $next = min($maxT, $curr + $sampleStepSec);
            if ($segIndex($next) !== $activeIdx) {
                return self::bisectAngleCrossing($fn, $targetAngle, $curr, $next, 1.0);
            }
            $curr = $next;
        }
        return $maxT;
    }

    /**
     * Finds the exact Unix timestamp of New Moon (elongation = 0°) <= or >= reference.
     */
    public static function findNearestNewMoonBefore(float $unixSec): float
    {
        $fn = static fn(float $t): float => self::norm360(self::getMoonTropicalLon($t) - self::getSunTropicalLon($t));
        // Walk backwards in 1-day steps up to 35 days until elongation crosses 0°
        $curr = $unixSec;
        $prevDiff = self::norm180Diff($fn($curr), 0.0);
        for ($i = 0; $i < 35; $i++) {
            $prev = $curr - 86400.0;
            $dPrev = self::norm180Diff($fn($prev), 0.0);
            if ($dPrev <= 0.0 && $prevDiff > 0.0) {
                return self::bisectAngleCrossing($fn, 0.0, $prev, $curr, 1.0);
            }
            $curr = $prev;
            $prevDiff = $dPrev;
        }
        return $unixSec - 29.53059 * 86400.0;
    }

    public static function findNextNewMoonAfter(float $unixSec): float
    {
        $fn = static fn(float $t): float => self::norm360(self::getMoonTropicalLon($t) - self::getSunTropicalLon($t));
        $curr = $unixSec + 86400.0;
        $prevDiff = self::norm180Diff($fn($curr), 0.0);
        for ($i = 0; $i < 35; $i++) {
            $next = $curr + 86400.0;
            $dNext = self::norm180Diff($fn($next), 0.0);
            if ($prevDiff <= 0.0 && $dNext > 0.0) {
                return self::bisectAngleCrossing($fn, 0.0, $curr, $next, 1.0);
            }
            $curr = $next;
            $prevDiff = $dNext;
        }
        return $unixSec + 29.53059 * 86400.0;
    }

    // --- TIMEZONE & DUAL TIME FORMATTING (DST-SAFE via PHP DateTimeZone) ---

    public static function getLocalMidnightUnix(string $dateStr, string $tz): float
    {
        $dt = new DateTimeImmutable($dateStr . ' 00:00:00', new DateTimeZone($tz));
        return (float) $dt->getTimestamp();
    }

    public static function addDaysToDateStr(string $dateStr, int $days): string
    {
        $dt = new DateTimeImmutable($dateStr . ' 12:00:00', new DateTimeZone('UTC'));
        $mod = $days >= 0 ? "+{$days} days" : "{$days} days";
        return $dt->modify($mod)->format('Y-m-d');
    }

    public static function getLocalDateStr(float $unixSec, string $tz): string
    {
        return (new DateTimeImmutable('@' . (int) round($unixSec)))
            ->setTimezone(new DateTimeZone($tz))
            ->format('Y-m-d');
    }

    public static function getLocalWeekday(float $unixSec, string $tz): int
    {
        // 'w' returns 0 (Sunday) through 6 (Saturday)
        return (int) (new DateTimeImmutable('@' . (int) round($unixSec)))
            ->setTimezone(new DateTimeZone($tz))
            ->format('w');
    }

    /**
     * @return array{vedic:string, vedicElapsed:string}
     */
    public static function formatVedicFromSeconds(int $elapsedSeconds): array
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
            'vedic' => sprintf('%02d घटी %02d पल %02d विपल', $ghatis, $pals, $vipals),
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
    public static function formatDualTime(float $unixSec, float $sunriseUnix, string $tz, string $baseDateStr): array
    {
        $dt = (new DateTimeImmutable('@' . (int) round($unixSec)))->setTimezone(new DateTimeZone($tz));
        $standard = $dt->format('h:i:s A');
        $iso = $dt->format('c');
        $utcIso = gmdate('Y-m-d\TH:i:s\Z', (int) round($unixSec));
        $localDate = $dt->format('Y-m-d');
        $nextDay = $localDate > $baseDateStr;
        $prevDay = $localDate < $baseDateStr;

        $elapsedSeconds = (int) round($unixSec - $sunriseUnix);
        $vedicFmt = self::formatVedicFromSeconds($elapsedSeconds);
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
    public static function formatDuration(float $durationSec): array
    {
        $totalSec = max(0, (int) round($durationSec));
        $h = intdiv($totalSec, 3600);
        $m = intdiv($totalSec % 3600, 60);
        $s = $totalSec % 60;
        $v = self::formatVedicFromSeconds($totalSec);
        return [
            'standard' => sprintf('%02d:%02d:%02d', $h, $m, $s),
            'vedic'    => $v['vedic'],
        ];
    }

    public static function formatDegMinSec(float $deg): string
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
