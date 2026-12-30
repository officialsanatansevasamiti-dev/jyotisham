<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

/**
 * Vedic Muhurat, Do-Ghati, Hora & Choghadiya Engine (Pure PHP 8.1+)
 * Uses exact local sunrise, sunset, and next sunrise with dual standard/Vedic times.
 */
final class Muhurat
{
    /**
     * Computes Abhijit, Rahu Kaal, Yamaganda, Gulika, Dusht Muhurta, Kantaka,
     * Yamaghanta, Kulika, Kalavela, Disha Shool, and all 30 Do-Ghati Muhurtas (15 day + 15 night).
     *
     * @return array<string,mixed>
     */
    public static function calculate(
        float $sr,
        float $ss,
        float $nextSr,
        int $wd,
        string $tz,
        string $dateStr
    ): array {
        $dayDur   = max(1.0, $ss - $sr);
        $nightDur = max(1.0, $nextSr - $ss);
        $octDur   = $dayDur / 8.0;

        $makeOct = static fn(string $nameHi, int $oct, bool $good, string $desc): array => [
            'nameHi'        => $nameHi,
            'start'         => TimeSystem::dual($sr + $oct * $octDur, $sr, $tz, $dateStr),
            'end'           => TimeSystem::dual($sr + ($oct + 1) * $octDur, $sr, $tz, $dateStr),
            'isAuspicious'  => $good,
            'descriptionHi' => $desc,
        ];

        $rahuKaal  = $makeOct('राहु काल', Constants::RAHU_OCTANT[$wd], false, 'इस अवधि में शुभ व नवीन कार्य आरंभ नहीं किए जाते।');
        $yamaganda = $makeOct('यमगण्ड', Constants::YAMAGANDA_OCTANT[$wd], false, 'महत्वपूर्ण एवं मांगलिक कार्यों से बचें।');
        $gulika    = $makeOct('गुलिक काल', Constants::GULIKA_OCTANT[$wd], true, 'पारंपरिक रूप से इस काल में किए गए कार्य पुनरावृत्ति वाले होते हैं।');

        $dayMuhDur   = $dayDur / 15.0;
        $nightMuhDur = $nightDur / 15.0;

        $makeDayMuh = static fn(int $idx1): array => [
            'start' => TimeSystem::dual($sr + ($idx1 - 1) * $dayMuhDur, $sr, $tz, $dateStr),
            'end'   => TimeSystem::dual($sr + $idx1 * $dayMuhDur, $sr, $tz, $dateStr),
        ];
        $makeNightMuh = static fn(int $idx1): array => [
            'start' => TimeSystem::dual($ss + ($idx1 - 1) * $nightMuhDur, $sr, $tz, $dateStr),
            'end'   => TimeSystem::dual($ss + $idx1 * $nightMuhDur, $sr, $tz, $dateStr),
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

        return [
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
        ];
    }

    /**
     * Computes 24 planetary Horas in both Sunrise-to-Sunrise and Midnight-to-Midnight formats.
     *
     * @return array{
     *   sunriseToSunrise:list<array<string,mixed>>,
     *   midnightToMidnight:list<array<string,mixed>>
     * }
     */
    public static function hora(
        float $sr,
        float $ss,
        float $nextSr,
        float $mid0,
        float $mid1,
        float $prevSr,
        float $prevSs,
        int $wd,
        int $prevWd,
        string $tz,
        string $dateStr
    ): array {
        $dayDur       = max(1.0, $ss - $sr);
        $nightDur     = max(1.0, $nextSr - $ss);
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
                'start'     => TimeSystem::dual($hS, $sr, $tz, $dateStr),
                'end'       => TimeSystem::dual($hE, $sr, $tz, $dateStr),
            ];
        }

        // prevSr kept in signature for parity/context; night hora spans prevSs -> sr
        unset($prevSr);
        $prevStartHora    = Constants::WEEKDAY_HORA_START[$prevWd];
        $prevNightHoraDur = max(1.0, $sr - $prevSs) / 12.0;
        $midHourDur       = ($mid1 - $mid0) / 24.0;

        $horaMidnight = [];
        for ($i = 0; $i < 24; $i++) {
            $hS   = $mid0 + $i * $midHourDur;
            $hE   = $hS + $midHourDur;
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
                'start'     => TimeSystem::dual($hS, $sr, $tz, $dateStr),
                'end'       => TimeSystem::dual($hE, $sr, $tz, $dateStr),
            ];
        }

        return [
            'sunriseToSunrise'   => $horaSunrise,
            'midnightToMidnight' => $horaMidnight,
        ];
    }

    /**
     * Computes Day (8) and Night (8) Choghadiya periods.
     *
     * @return array{
     *   day:list<array<string,mixed>>,
     *   night:list<array<string,mixed>>
     * }
     */
    public static function choghadiya(
        float $sr,
        float $ss,
        float $nextSr,
        int $wd,
        string $tz,
        string $dateStr
    ): array {
        $dayOctDur   = max(1.0, $ss - $sr) / 8.0;
        $nightOctDur = max(1.0, $nextSr - $ss) / 8.0;

        $day = [];
        foreach (Constants::DAY_CHOGHADIYA_ORDER[$wd] as $i => $key) {
            $cm = Constants::CHOGHADIYA_META[$key];
            $day[] = [
                'number'    => $i + 1,
                'key'       => $key,
                'nameHi'    => $cm['nameHi'],
                'nameEn'    => $cm['nameEn'],
                'quality'   => $cm['quality'],
                'meaningHi' => $cm['meaningHi'],
                'start'     => TimeSystem::dual($sr + $i * $dayOctDur, $sr, $tz, $dateStr),
                'end'       => TimeSystem::dual($sr + ($i + 1) * $dayOctDur, $sr, $tz, $dateStr),
            ];
        }

        $night = [];
        foreach (Constants::NIGHT_CHOGHADIYA_ORDER[$wd] as $i => $key) {
            $cm = Constants::CHOGHADIYA_META[$key];
            $night[] = [
                'number'    => $i + 1,
                'key'       => $key,
                'nameHi'    => $cm['nameHi'],
                'nameEn'    => $cm['nameEn'],
                'quality'   => $cm['quality'],
                'meaningHi' => $cm['meaningHi'],
                'start'     => TimeSystem::dual($ss + $i * $nightOctDur, $sr, $tz, $dateStr),
                'end'       => TimeSystem::dual($ss + ($i + 1) * $nightOctDur, $sr, $tz, $dateStr),
            ];
        }

        return [
            'day'   => $day,
            'night' => $night,
        ];
    }
}
