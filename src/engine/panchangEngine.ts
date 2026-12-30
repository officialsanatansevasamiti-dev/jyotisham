/**
 * Vedic Panchang Calculation Engine (Drik Ganita & Lahiri Chitrapaksha Ayanamsha)
 * 100% real astronomical calculations via `astronomy-engine`.
 * ZERO mock, sample, or hardcoded Panchang data.
 *
 * Standards:
 *  - Ephemeris: astronomy-engine (VSOP87/ELP2000-grade apparent geocentric positions)
 *  - Ayanamsha: True Lahiri Chitrapaksha (IAE / SE_SIDM_LAHIRI, dynamic J2000 + IAU precession + nutation)
 *  - Sunrise/Sunset: Upper limb + atmospheric refraction (-0.8333°), exact local IANA timezone (DST-safe)
 *  - Nodes (Rahu/Ketu): True Lunar Ascending Node (Meeus Ch. 47) with Mean Node also provided
 *  - Vedic Day: Sunrise to next Sunrise (all transitions computed via bisection root-finding to < 1s)
 */

import * as Astronomy from 'astronomy-engine';
import {
  DualTime,
  addDaysToDateStr,
  bisectAngleCrossing,
  findAngleSegments,
  findLocalRiseSet,
  findSegmentEndAfter,
  findSegmentStartBefore,
  formatDegMinSec,
  formatDualTime,
  formatDuration,
  getBodySiderealLon,
  getBodySiderealSpeed,
  getJulianDateUT,
  getKaranFromNumber,
  getLahiriAyanamsha,
  getLocalDateStr,
  getLocalMidnightUtc,
  getLocalWeekday,
  getMeanRahuTropicalLon,
  getMoonSiderealLon,
  getRahuSiderealLon,
  getRahuSiderealSpeed,
  getSiderealLagnaLon,
  getSunSiderealLon,
  getTzOffsetMs,
  isValidTimezone,
  norm360
} from './astronomy.js';
import {
  CHOGHADIYA_META,
  DAY_CHOGHADIYA_ORDER,
  DAY_MUHURTAS,
  DISHA_SHOOL_HI,
  DISHA_SHOOL_PARIHAR_HI,
  DUSHT_DAY_INDICES,
  DUSHT_NIGHT_INDICES,
  GULIKA_OCTANT,
  HORA_SEQUENCE,
  KALAVELA_DAY_IDX,
  KANTAKA_DAY_IDX,
  KARANS_EN,
  KARANS_HI,
  KULIKA_DAY_IDX,
  LAGNA_META,
  MAAS_HI,
  NAKSHATRAS_EN,
  NAKSHATRAS_HI,
  NAKSHATRA_LORDS_HI,
  NIGHT_CHOGHADIYA_ORDER,
  NIGHT_MUHURTAS,
  PANCHAK_BY_WEEKDAY,
  RAHU_OCTANT,
  RASHI_NAMES_EN,
  RASHI_NAMES_HI,
  SAMVATSARS_HI,
  SAURA_MAAS_HI,
  TITHIS_EN,
  TITHIS_HI,
  WEEKDAYS_EN,
  WEEKDAYS_HI,
  WEEKDAY_HORA_START_IDX,
  YAMAGANDA_OCTANT,
  YAMAGHANTA_DAY_IDX,
  YOGAS_EN,
  YOGAS_HI,
  getBhadraVaas
} from './constants.js';

export interface GeoCoords {
  lat: number;
  lon: number;
  tz: string;
  date: string; // YYYY-MM-DD
  locationName?: string;
}

export interface PlanetaryPosition {
  shortHi: string;
  planetHi: string;
  planetEn: string;
  siderealLongitude: number;
  meanSiderealLongitude?: number;
  rashiIndex: number; // 0: Mesha to 11: Meena
  rashiHi: string;
  rashiEn: string;
  degreeInRashi: number;
  degreeStr: string;
  nakshatraHi: string;
  pada: number;
  speedDegPerDay: number;
  isRetrograde: boolean;
}

const PLANET_SHORTS: Record<string, string> = {
  Sun: 'सू',
  Moon: 'चं',
  Mars: 'मं',
  Mercury: 'बु',
  Jupiter: 'गु',
  Venus: 'शु',
  Saturn: 'श',
  Rahu: 'रा',
  Ketu: 'के'
};

/**
 * Helper angular functions over epoch milliseconds
 */
const sunSidAtMs = (ms: number) => getSunSiderealLon(Astronomy.MakeTime(new Date(ms)));
const moonSidAtMs = (ms: number) => getMoonSiderealLon(Astronomy.MakeTime(new Date(ms)));
const tithiAngleAtMs = (ms: number) => norm360(moonSidAtMs(ms) - sunSidAtMs(ms));
const yogaAngleAtMs = (ms: number) => norm360(moonSidAtMs(ms) + sunSidAtMs(ms));

/**
 * Computes exact Hindu Lunar Month (Amant & Purnimant), Vikram/Shaka/Kali Samvat,
 * Samvatsar, Ayan, and Ritu dynamically from real solar & lunar transits.
 */
function computeSamvatAndMaas(sunriseDate: Date, sunSidereal: number) {
  const srTime = Astronomy.MakeTime(sunriseDate);

  // Find previous New Moon (Amavasya, elongation 0°) and next New Moon
  const searchBackStart = Astronomy.MakeTime(new Date(sunriseDate.getTime() - 32 * 86400000));
  let prevNewMoon = Astronomy.SearchMoonPhase(0, searchBackStart, 35);
  // Ensure prevNewMoon is strictly <= sunriseDate
  if (!prevNewMoon || prevNewMoon.date.getTime() > sunriseDate.getTime()) {
    const earlier = Astronomy.MakeTime(new Date(sunriseDate.getTime() - 62 * 86400000));
    prevNewMoon = Astronomy.SearchMoonPhase(0, earlier, 35);
  }
  while (prevNewMoon) {
    const nextCheck = Astronomy.SearchMoonPhase(0, Astronomy.MakeTime(new Date(prevNewMoon.date.getTime() + 2 * 86400000)), 35);
    if (nextCheck && nextCheck.date.getTime() <= sunriseDate.getTime()) {
      prevNewMoon = nextCheck;
    } else {
      break;
    }
  }
  const nextNewMoon = prevNewMoon
    ? Astronomy.SearchMoonPhase(0, Astronomy.MakeTime(new Date(prevNewMoon.date.getTime() + 2 * 86400000)), 35)
    : null;

  // Amant lunar month is named by the Rashi the Sun enters (or occupies right after) during this lunar month.
  // Specifically, Sun's sidereal rashi at prevNewMoon -> rashiIndex + 1 = lunar month index
  // (Sun in Meena (11) at Amavasya -> Chaitra (0); Sun in Dhanu (8) -> Pausha (9), etc.)
  const sunAtPrevNM = prevNewMoon ? getSunSiderealLon(prevNewMoon) : sunSidereal;
  const sunAtNextNM = nextNewMoon ? getSunSiderealLon(nextNewMoon) : sunSidereal;
  const rashiAtPrevNM = Math.floor(sunAtPrevNM / 30) % 12;
  const rashiAtNextNM = Math.floor(sunAtNextNM / 30) % 12;

  const isAdhikMaas = prevNewMoon && nextNewMoon ? rashiAtPrevNM === rashiAtNextNM : false;
  // Standard North Indian Amant month index: (rashiAtPrevNM + 1) % 12
  const amantIdx = (rashiAtPrevNM + 1) % 12;
  const amantMaasBase = MAAS_HI[amantIdx];
  const amantMaas = isAdhikMaas ? `अधिक ${amantMaasBase}` : amantMaasBase;

  // Determine Paksha at sunrise
  const elong = norm360(getMoonSiderealLon(srTime) - sunSidereal);
  const isKrishna = elong >= 180;
  // Purnimant month leads Amant by 1 month during Krishna Paksha
  const purnimantIdx = isKrishna ? (amantIdx + 1) % 12 : amantIdx;
  const purnimantMaasBase = MAAS_HI[purnimantIdx];
  const purnimantMaas = isAdhikMaas ? `अधिक ${purnimantMaasBase}` : purnimantMaasBase;

  // Saura Maas (solar month = Sun's sidereal rashi)
  const sunRashiIdx = Math.floor(sunSidereal / 30) % 12;
  const sauraMaas = SAURA_MAAS_HI[sunRashiIdx];

  // Ayan (Sidereal Makara Sankranti basis: Makar(9)..Mithun(2) = Uttarayana, Kark(3)..Dhanu(8) = Dakshinayana)
  const ayan = sunRashiIdx >= 9 || sunRashiIdx <= 2 ? 'उत्तरायण' : 'दक्षिणायन';

  // Vedic Ritu (6 seasons, based on Amant lunar month pairs)
  const rituMap: Record<number, string> = {
    0: 'वसंत', 1: 'वसंत',     // Chaitra, Vaishakha
    2: 'ग्रीष्म', 3: 'ग्रीष्म', // Jyeshtha, Ashadha
    4: 'वर्षा', 5: 'वर्षा',     // Shravana, Bhadrapada
    6: 'शरद', 7: 'शरद',         // Ashwin, Kartika
    8: 'हेमंत', 9: 'हेमंत',     // Margashirsha, Pausha
    10: 'शिशिर', 11: 'शिशिर'    // Magha, Phalguna
  };
  const ritu = rituMap[amantIdx] || 'शिशिर';

  // Approximate Gregorian year & Hindu New Year boundary (Chaitra Shukla Pratipada ≈ Sun in Meena/Mesha)
  const gYear = sunriseDate.getUTCFullYear();
  const gMonth = sunriseDate.getUTCMonth() + 1; // 1..12
  // Before Chaitra (i.e. Jan–Mar while Sun is in Dhanu/Makar/Kumbha or Krishna Paksha of Phalguna)
  const isBeforeHinduNewYear = gMonth <= 3 || (gMonth === 4 && amantIdx >= 10);
  const shaka = gYear - 78 - (isBeforeHinduNewYear ? 1 : 0);
  const vikram = gYear + 57 - (isBeforeHinduNewYear ? 1 : 0);
  const kali = gYear + 3101 - (isBeforeHinduNewYear ? 1 : 0);

  // 60-year Samvatsar (Southern Shaka & Northern Vikram indices)
  // Standard formula: Shaka Samvatsar index = (shaka + 11) % 60 (Prabhava=0 -> Shaka 1948 = 1959 % 60 = 39 = Parabhava)
  const shakaSamvatsarIdx = ((shaka + 11) % 60 + 60) % 60;
  // North Indian Vikram Samvatsar (approx leads by 12 in classical Surya Siddhanta cycle)
  const vikramSamvatsarIdx = ((vikram + 9) % 60 + 60) % 60;

  return {
    vikram,
    vikramSamvatsar: SAMVATSARS_HI[vikramSamvatsarIdx],
    shaka,
    shakaSamvatsar: SAMVATSARS_HI[shakaSamvatsarIdx],
    kali,
    ayan,
    ritu,
    purnimantMaas,
    amantMaas,
    sauraMaas,
    isAdhikMaas,
    purnimantIndex: purnimantIdx,
    amantIndex: amantIdx
  };
}

/**
 * Dynamic rule-based Hindu festival & vrata detector based on exact Tithi, Paksha, Maas,
 * Weekday, Nakshatra, and Solar Sankranti occurring on that Vedic day.
 */
function detectFestivals(params: {
  tithis: { tithiNum1To30: number; pakshaHi: string; nameHi: string }[];
  nakshatras: { index: number }[];
  weekday: number;
  amantIndex: number;
  purnimantIndex: number;
  isAdhikMaas: boolean;
  sunRashiAtSunrise: number;
  sunRashiAtNextSunrise: number;
  gregorianDate: string;
}): { nameHi: string; type: 'vrata' | 'festival' | 'sankranti' | 'auspicious'; descriptionHi: string }[] {
  const { tithis, nakshatras, weekday, amantIndex, purnimantIndex, isAdhikMaas, sunRashiAtSunrise, sunRashiAtNextSunrise } = params;
  const fests: { nameHi: string; type: 'vrata' | 'festival' | 'sankranti' | 'auspicious'; descriptionHi: string }[] = [];
  const tNums = new Set(tithis.map(t => t.tithiNum1To30));
  const seen = new Set<string>();
  const add = (nameHi: string, type: 'vrata' | 'festival' | 'sankranti' | 'auspicious', descriptionHi: string) => {
    if (!seen.has(nameHi)) {
      seen.add(nameHi);
      fests.push({ nameHi, type, descriptionHi });
    }
  };

  // Monthly Vrattas
  if (tNums.has(11)) add('शुक्ल पक्ष एकादशी व्रत', 'vrata', 'भगवान श्रीहरि विष्णु को समर्पित एकादशी व्रत।');
  if (tNums.has(26)) add('कृष्ण पक्ष एकादशी व्रत', 'vrata', 'भगवान श्रीहरि विष्णु को समर्पित एकादशी व्रत।');
  if (tNums.has(13) || tNums.has(28)) {
    const prefix = weekday === 1 ? 'सोम ' : weekday === 2 ? 'भौम ' : weekday === 6 ? 'शनि ' : '';
    add(`${prefix}प्रदोष व्रत`, 'vrata', 'भगवान शिव की आराधना हेतु प्रदोष काल में अत्यंत पुण्यदायी व्रत।');
  }
  if (tNums.has(19)) add('संकष्टी चतुर्थी', 'vrata', 'भगवान श्रीगणेश को समर्पित कृष्ण पक्ष चतुर्थी व्रत।');
  if (tNums.has(4)) add('विनायक चतुर्थी', 'vrata', 'भगवान श्रीगणेश की पूजा हेतु शुक्ल पक्ष चतुर्थी।');
  if (tNums.has(29)) add('मासिक शिवरात्रि', 'vrata', 'भगवान शिव को समर्पित कृष्ण चतुर्दशी व्रत।');
  if (tNums.has(30)) {
    const prefix = weekday === 1 ? 'सोमवती ' : weekday === 6 ? 'शनि ' : '';
    add(`${prefix}अमावस्या`, 'vrata', 'पितृ तर्पण, स्नान एवं दान हेतु पुण्य तिथि।');
  }
  if (tNums.has(15)) add('पूर्णिमा व्रत', 'vrata', 'सत्यनारायण पूजा, स्नान और दान हेतु शुभ पूर्णिमा तिथि।');
  if (tNums.has(8)) add('मासिक दुर्गाष्टमी', 'vrata', 'माँ दुर्गा की आराधना हेतु शुक्ल अष्टमी।');
  if (tNums.has(23)) add('कालाष्टमी', 'vrata', 'भगवान काल भैरव को समर्पित कृष्ण अष्टमी।');
  if (tNums.has(6)) add('स्कन्द षष्ठी', 'vrata', 'भगवान कार्तिकेय की आराधना।');

  // Auspicious Yogas (Ravi/Guru Pushya, Sarvartha Siddhi simplified check on Pushya/Rohini)
  if (nakshatras.some(n => n.index === 7)) {
    if (weekday === 0) add('रवि पुष्य योग', 'auspicious', 'स्वर्ण, वाहन व नए कार्य प्रारंभ हेतु अत्यंत शुभ योग।');
    else if (weekday === 4) add('गुरु पुष्य योग', 'auspicious', 'समृद्धि, व्यापार व निवेश हेतु सर्वोत्तम शुभ योग।');
  }
  if (nakshatras.some(n => n.index === 3)) add('रोहिणी व्रत', 'vrata', 'जैन परंपरा में विशेष रूप से पूज्य रोहिणी नक्षत्र व्रत।');

  // Solar Sankranti (Sun ingress into next sidereal Rashi)
  if (sunRashiAtSunrise !== sunRashiAtNextSunrise) {
    const sName = RASHI_NAMES_HI[sunRashiAtNextSunrise];
    const special = sunRashiAtNextSunrise === 9 ? ' (मकर संक्रांति / उत्तरायण)' : sunRashiAtNextSunrise === 0 ? ' (मेष संक्रांति / वैशाखी)' : '';
    add(`${sName} संक्रांति${special}`, 'sankranti', `सूर्य का ${sName} राशि में प्रवेश; दान-पुण्य का विशेष महत्व।`);
  }

  // Annual Major Festivals (skip during Adhik Maas)
  if (!isAdhikMaas) {
    if (amantIndex === 0 && tNums.has(1)) add('चैत्र नवरात्रि प्रारंभ / गुड़ी पड़वा', 'festival', 'हिन्दू नववर्ष एवं वासंतिक नवरात्रि प्रारंभ।');
    if (amantIndex === 0 && tNums.has(9)) add('राम नवमी', 'festival', 'मर्यादा पुरुषोत्तम श्रीराम प्राकट्योत्सव।');
    if (amantIndex === 0 && tNums.has(15)) add('हनुमान जन्मोत्सव', 'festival', 'संकटमोचन श्रीहनुमान जी का प्राकट्योत्सव।');
    if (amantIndex === 1 && tNums.has(3)) add('अक्षय तृतीया', 'festival', 'अक्षय पुण्य एवं अबूझ मुहूर्त।');
    if (amantIndex === 4 && tNums.has(15)) add('रक्षा बंधन', 'festival', 'भाई-बहन के पावन स्नेह का महापर्व।');
    if (purnimantIndex === 5 && tNums.has(23)) add('श्रीकृष्ण जन्माष्टमी', 'festival', 'भगवान श्रीकृष्ण का जन्मोत्सव।');
    if (amantIndex === 5 && tNums.has(4)) add('गणेश चतुर्थी', 'festival', 'भगवान श्रीगणेश प्राकट्योत्सव।');
    if (amantIndex === 6 && tNums.has(1)) add('शारदीय नवरात्रि प्रारंभ', 'festival', 'माँ जगदम्बा की नौ दिवसीय उपासना का प्रारंभ।');
    if (amantIndex === 6 && tNums.has(10)) add('विजयादशमी (दशहरा)', 'festival', 'अधर्म पर धर्म की विजय का महापर्व।');
    if (purnimantIndex === 7 && tNums.has(28)) add('धनतेरस (धनत्रयोदशी)', 'festival', 'भगवान धन्वंतरि एवं कुबेर पूजा।');
    if (purnimantIndex === 7 && tNums.has(30)) add('दीपावली', 'festival', 'महालक्ष्मी पूजन एवं दीपों का महापर्व।');
    if (purnimantIndex === 11 && tNums.has(29)) add('महाशिवरात्रि', 'festival', 'भगवान शिव एवं माँ पार्वती के विवाह का महापर्व।');
    if (amantIndex === 11 && tNums.has(15)) add('होलिका दहन', 'festival', 'भक्त प्रह्लाद की भक्ति और बुराई पर अच्छाई की विजय।');
  }

  return fests;
}

/**
 * Main Drik Ganita Daily Panchang Calculator
 */
export function calculatePanchang(coords: GeoCoords) {
  if (!isValidTimezone(coords.tz)) {
    throw new Error(`Invalid IANA timezone: ${coords.tz}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(coords.date)) {
    throw new Error(`Invalid date format (expected YYYY-MM-DD): ${coords.date}`);
  }
  if (Number.isNaN(coords.lat) || coords.lat < -90 || coords.lat > 90) {
    throw new Error(`Invalid latitude: ${coords.lat}`);
  }
  if (Number.isNaN(coords.lon) || coords.lon < -180 || coords.lon > 180) {
    throw new Error(`Invalid longitude: ${coords.lon}`);
  }

  const observer = new Astronomy.Observer(coords.lat, coords.lon, 0);
  const nextDateStr = addDaysToDateStr(coords.date, 1);
  const afterNextDateStr = addDaysToDateStr(coords.date, 2);

  const localMidnightUtc = getLocalMidnightUtc(coords.date, coords.tz);
  const nextLocalMidnightUtc = getLocalMidnightUtc(nextDateStr, coords.tz);
  const afterNextLocalMidnightUtc = getLocalMidnightUtc(afterNextDateStr, coords.tz);

  // Exact local Sunrise, Sunset, Next Sunrise, Moonrise, Moonset (upper limb + -0.8333° refraction)
  const rawSunrise = findLocalRiseSet(Astronomy.Body.Sun, observer, +1, localMidnightUtc, nextLocalMidnightUtc);
  const rawSunset = findLocalRiseSet(Astronomy.Body.Sun, observer, -1, localMidnightUtc, nextLocalMidnightUtc);
  const rawNextSunrise = findLocalRiseSet(Astronomy.Body.Sun, observer, +1, nextLocalMidnightUtc, afterNextLocalMidnightUtc);

  const isPolarEdge = !rawSunrise || !rawSunset || !rawNextSunrise;
  // For extreme polar day/night latitudes where sun does not rise/set, anchor Vedic clock at local solar 06:00 / 18:00
  const sunriseDate = rawSunrise ?? new Date(localMidnightUtc.getTime() + 6 * 3600000);
  const sunsetDate = rawSunset ?? new Date(localMidnightUtc.getTime() + 18 * 3600000);
  const nextSunriseDate = rawNextSunrise ?? new Date(nextLocalMidnightUtc.getTime() + 6 * 3600000);

  const moonriseDate = findLocalRiseSet(Astronomy.Body.Moon, observer, +1, localMidnightUtc, nextLocalMidnightUtc);
  const moonsetDate = findLocalRiseSet(Astronomy.Body.Moon, observer, -1, localMidnightUtc, nextLocalMidnightUtc);

  const srMs = sunriseDate.getTime();
  const ssMs = sunsetDate.getTime();
  const nextSrMs = nextSunriseDate.getTime();
  const dayDurationMs = Math.max(1, ssMs - srMs);
  const nightDurationMs = Math.max(1, nextSrMs - ssMs);

  const srTime = Astronomy.MakeTime(sunriseDate);
  const nextSrTime = Astronomy.MakeTime(nextSunriseDate);

  // Exact local weekday in location's timezone
  const dayOfWeek = getLocalWeekday(sunriseDate, coords.tz);
  const weekdayHi = WEEKDAYS_HI[dayOfWeek];
  const weekdayEn = WEEKDAYS_EN[dayOfWeek];

  // Dynamic Ayanamsha at Sunrise
  const ayanamshaDeg = getLahiriAyanamsha(srTime, true);
  const ayanamshaMeanDeg = getLahiriAyanamsha(srTime, false);
  const jdUT = getJulianDateUT(srTime);
  const tzOffsetMin = Math.round(getTzOffsetMs(sunriseDate, coords.tz) / 60000);
  const tzSign = tzOffsetMin >= 0 ? '+' : '-';
  const utcOffsetStr = `${tzSign}${String(Math.floor(Math.abs(tzOffsetMin) / 60)).padStart(2, '0')}:${String(Math.abs(tzOffsetMin) % 60).padStart(2, '0')}`;

  // Sun & Moon Sidereal longitudes at sunrise
  const sunSidereal = getSunSiderealLon(srTime);
  const sunSiderealNextSr = getSunSiderealLon(nextSrTime);
  const moonSidereal = getMoonSiderealLon(srTime);
  const sunRashiIdx = Math.floor(sunSidereal / 30) % 12;
  const sunRashiNextSrIdx = Math.floor(sunSiderealNextSr / 30) % 12;
  const moonRashiIdx = Math.floor(moonSidereal / 30) % 12;

  // Real Moon Illumination & Phase at sunrise
  const moonIllum = Astronomy.Illumination(Astronomy.Body.Moon, srTime);
  const phaseFraction = moonIllum.phase_fraction;
  const illuminationPct = `${(phaseFraction * 100).toFixed(1)}%`;
  const moonElong = norm360(moonSidereal - sunSidereal);
  const isWaxing = moonElong < 180;
  const pakshaHi = isWaxing ? 'शुक्ल' : 'कृष्ण';
  const pakshaEn = isWaxing ? 'Shukla' : 'Krishna';

  // Exact Moon Rashi transition during sunrise-to-next-sunrise
  const moonRashiSegs = findAngleSegments(moonSidAtMs, 30, srMs, nextSrMs, 15 * 60 * 1000, 1);
  const moonRashiTransitions = moonRashiSegs.map(seg => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(moonSidAtMs, 30, srMs, 60 * 3600000, 30 * 60000) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(moonSidAtMs, 30, nextSrMs, 60 * 3600000, 30 * 60000) : seg.endDate;
    return {
      rashiIndex: seg.index,
      rashiHi: RASHI_NAMES_HI[seg.index],
      rashiEn: RASHI_NAMES_EN[seg.index],
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });
  const moonRashiChangedToday = moonRashiSegs.length > 1;
  const moonRashiTill = moonRashiChangedToday
    ? formatDualTime(moonRashiSegs[0].endDate, sunriseDate, coords.tz, coords.date)
    : moonRashiTransitions[0].end;
  const moonRashiNext = moonRashiChangedToday ? RASHI_NAMES_HI[moonRashiSegs[1].index] : RASHI_NAMES_HI[(moonRashiIdx + 1) % 12];

  // Dynamic Samvat, Maas, Ayan, Ritu
  const samvat = computeSamvatAndMaas(sunriseDate, sunSidereal);

  // --- ALL TITHIS (sunrise to next sunrise) ---
  const tithiSegs = findAngleSegments(tithiAngleAtMs, 12, srMs, nextSrMs, 15 * 60 * 1000, 1);
  const tithis = tithiSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(tithiAngleAtMs, 12, srMs, 32 * 3600000, 20 * 60000) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(tithiAngleAtMs, 12, nextSrMs, 32 * 3600000, 20 * 60000) : seg.endDate;
    const idx = seg.index; // 0..29
    const tPakshaHi = idx < 15 ? 'शुक्ल' : 'कृष्ण';
    const tPakshaEn = idx < 15 ? 'Shukla' : 'Krishna';
    return {
      index: idx,
      tithiNum1To30: idx + 1,
      nameHi: TITHIS_HI[idx],
      fullNameHi: `${tPakshaHi} पक्ष ${TITHIS_HI[idx]}`,
      nameEn: `${tPakshaEn} ${TITHIS_EN[idx]}`,
      pakshaHi: tPakshaHi,
      pakshaEn: tPakshaEn,
      isActiveAtSunrise: i === 0,
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });

  // --- ALL NAKSHATRAS (sunrise to next sunrise, with Pada 1–4) ---
  const NAK_STEP = 360 / 27;
  const nakSegs = findAngleSegments(moonSidAtMs, NAK_STEP, srMs, nextSrMs, 15 * 60 * 1000, 1);
  const nakshatras = nakSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(moonSidAtMs, NAK_STEP, srMs, 32 * 3600000, 20 * 60000) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(moonSidAtMs, NAK_STEP, nextSrMs, 32 * 3600000, 20 * 60000) : seg.endDate;
    const idx = seg.index;
    const refMs = i === 0 ? srMs : Math.min(actualStart.getTime() + 1000, actualEnd.getTime());
    const mLon = moonSidAtMs(refMs);
    const frac = (mLon / NAK_STEP) - Math.floor(mLon / NAK_STEP);
    const pada = Math.floor(frac * 4) + 1;
    // Exact pada transition times inside [srMs, nextSrMs]
    const padaStep = NAK_STEP / 4;
    const pStartIdx = idx * 4;
    const padaTransitions = [1, 2, 3, 4].map(p => {
      const pTargetStart = norm360((pStartIdx + p - 1) * padaStep);
      const pTargetEnd = norm360((pStartIdx + p) * padaStep);
      const pLo = actualStart.getTime() - 60000;
      const pHi = actualEnd.getTime() + 60000;
      const pS = p === 1 ? actualStart : bisectAngleCrossing(moonSidAtMs, pTargetStart, pLo, pHi, 1000);
      const pE = p === 4 ? actualEnd : bisectAngleCrossing(moonSidAtMs, pTargetEnd, pLo, pHi, 1000);
      return {
        pada: p,
        start: formatDualTime(pS, sunriseDate, coords.tz, coords.date),
        end: formatDualTime(pE, sunriseDate, coords.tz, coords.date)
      };
    });

    return {
      index: idx,
      nameHi: NAKSHATRAS_HI[idx],
      nameEn: NAKSHATRAS_EN[idx],
      lordHi: NAKSHATRA_LORDS_HI[idx],
      pada,
      isActiveAtSunrise: i === 0,
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date),
      padas: padaTransitions
    };
  });

  // --- ALL YOGAS (sunrise to next sunrise) ---
  const yogaSegs = findAngleSegments(yogaAngleAtMs, NAK_STEP, srMs, nextSrMs, 15 * 60 * 1000, 1);
  const yogas = yogaSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(yogaAngleAtMs, NAK_STEP, srMs, 32 * 3600000, 20 * 60000) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(yogaAngleAtMs, NAK_STEP, nextSrMs, 32 * 3600000, 20 * 60000) : seg.endDate;
    return {
      index: seg.index,
      nameHi: YOGAS_HI[seg.index],
      nameEn: YOGAS_EN[seg.index],
      isActiveAtSunrise: i === 0,
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });

  // --- ALL KARANS (sunrise to next sunrise, flagging Vishti/Bhadra) ---
  const karanSegs = findAngleSegments(tithiAngleAtMs, 6, srMs, nextSrMs, 10 * 60 * 1000, 1);
  const karans = karanSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(tithiAngleAtMs, 6, srMs, 18 * 3600000, 10 * 60000) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(tithiAngleAtMs, 6, nextSrMs, 18 * 3600000, 10 * 60000) : seg.endDate;
    const karanNum1To60 = seg.index + 1;
    const { karanIndex, isBhadra } = getKaranFromNumber(karanNum1To60);
    return {
      index: karanIndex,
      karanNum: karanNum1To60,
      nameHi: KARANS_HI[karanIndex],
      nameEn: KARANS_EN[karanIndex],
      isBhadra,
      isActiveAtSunrise: i === 0,
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });

  // --- MUHURATS ---
  const octantMs = dayDurationMs / 8;
  const makeOctant = (nameHi: string, oct: number, isAuspicious: boolean, descriptionHi?: string) => ({
    nameHi,
    start: formatDualTime(new Date(srMs + oct * octantMs), sunriseDate, coords.tz, coords.date),
    end: formatDualTime(new Date(srMs + (oct + 1) * octantMs), sunriseDate, coords.tz, coords.date),
    isAuspicious,
    ...(descriptionHi ? { descriptionHi } : {})
  });

  const rahuKaal = makeOctant('राहु काल', RAHU_OCTANT[dayOfWeek], false, 'इस अवधि में शुभ व नवीन कार्य आरंभ नहीं किए जाते।');
  const yamaganda = makeOctant('यमगण्ड', YAMAGANDA_OCTANT[dayOfWeek], false, 'महत्वपूर्ण एवं मांगलिक कार्यों से बचें।');
  const gulika = makeOctant('गुलिक काल', GULIKA_OCTANT[dayOfWeek], true, 'पारंपरिक रूप से इस काल में किए गए कार्य पुनरावृत्ति वाले होते हैं।');

  // 15 Day Muhurtas + 15 Night Muhurtas (30 Do Ghati Muhurtas total)
  const dayMuhMs = dayDurationMs / 15;
  const nightMuhMs = nightDurationMs / 15;
  const makeDayMuh = (idx1: number) => ({
    start: formatDualTime(new Date(srMs + (idx1 - 1) * dayMuhMs), sunriseDate, coords.tz, coords.date),
    end: formatDualTime(new Date(srMs + idx1 * dayMuhMs), sunriseDate, coords.tz, coords.date)
  });
  const makeNightMuh = (idx1: number) => ({
    start: formatDualTime(new Date(ssMs + (idx1 - 1) * nightMuhMs), sunriseDate, coords.tz, coords.date),
    end: formatDualTime(new Date(ssMs + idx1 * nightMuhMs), sunriseDate, coords.tz, coords.date)
  });

  const abhijitRange = makeDayMuh(8);
  const wednesdayCaution = dayOfWeek === 3;
  const abhijit = {
    nameHi: 'अभिजीत मुहूर्त',
    ...abhijitRange,
    isAuspicious: !wednesdayCaution,
    wednesdayCaution,
    noteHi: wednesdayCaution
      ? 'बुधवार को अभिजीत मुहूर्त में शुभ कार्यों से बचने की परंपरा है।'
      : 'सर्वोत्तम शुभ मुहूर्त (15 दिन के मुहूर्तों में 8वां मुहूर्त)।'
  };

  const dushtMuhurta = [
    ...(DUSHT_DAY_INDICES[dayOfWeek] || []).map(i => ({ period: 'day' as const, index: i, ...makeDayMuh(i) })),
    ...(DUSHT_NIGHT_INDICES[dayOfWeek] || []).map(i => ({ period: 'night' as const, index: i, ...makeNightMuh(i) }))
  ];
  const kantaka = { nameHi: 'कंटक', ...makeDayMuh(KANTAKA_DAY_IDX[dayOfWeek]) };
  const yamaghanta = { nameHi: 'यमघण्ट', ...makeDayMuh(YAMAGHANTA_DAY_IDX[dayOfWeek]) };
  const kulika = { nameHi: 'कुलिक', ...makeDayMuh(KULIKA_DAY_IDX[dayOfWeek]) };
  const kalavela = { nameHi: 'कालवेला / अर्द्धयाम', ...makeDayMuh(KALAVELA_DAY_IDX[dayOfWeek]) };

  const doGhati = [
    ...DAY_MUHURTAS.map((m, idx) => ({
      number: idx + 1,
      period: 'day' as const,
      nameHi: m.nameHi,
      ok: m.ok && !(dayOfWeek === 3 && idx === 7),
      ...makeDayMuh(idx + 1)
    })),
    ...NIGHT_MUHURTAS.map((m, idx) => ({
      number: idx + 16,
      period: 'night' as const,
      nameHi: m.nameHi,
      ok: m.ok,
      ...makeNightMuh(idx + 1)
    }))
  ];

  // --- HORA: Sunrise-to-Sunrise (24) ---
  const dayHoraMs = dayDurationMs / 12;
  const nightHoraMs = nightDurationMs / 12;
  const startHoraIdx = WEEKDAY_HORA_START_IDX[dayOfWeek];
  const horaSunriseToSunrise = Array.from({ length: 24 }, (_, i) => {
    const hMeta = HORA_SEQUENCE[(startHoraIdx + i) % 7];
    const isDay = i < 12;
    const hStart = isDay ? srMs + i * dayHoraMs : ssMs + (i - 12) * nightHoraMs;
    const hEnd = isDay ? srMs + (i + 1) * dayHoraMs : ssMs + (i - 11) * nightHoraMs;
    return {
      number: i + 1,
      period: isDay ? ('day' as const) : ('night' as const),
      lordHi: hMeta.lordHi,
      lordEn: hMeta.lordEn,
      quality: hMeta.quality,
      purposeHi: hMeta.purposeHi,
      start: formatDualTime(new Date(hStart), sunriseDate, coords.tz, coords.date),
      end: formatDualTime(new Date(hEnd), sunriseDate, coords.tz, coords.date)
    };
  });

  // --- HORA: Midnight-to-Midnight (24 equal clock hours in local tz) ---
  const midStartMs = localMidnightUtc.getTime();
  const midEndMs = nextLocalMidnightUtc.getTime();
  const midHourMs = (midEndMs - midStartMs) / 24;
  // Find which planetary hora of the Vedic day covers each clock hour
  const prevDateStr = addDaysToDateStr(coords.date, -1);
  const prevLocalMidUtc = getLocalMidnightUtc(prevDateStr, coords.tz);
  const prevSunrise = findLocalRiseSet(Astronomy.Body.Sun, observer, +1, prevLocalMidUtc, localMidnightUtc)
    ?? new Date(prevLocalMidUtc.getTime() + 6 * 3600000);
  const prevSunset = findLocalRiseSet(Astronomy.Body.Sun, observer, -1, prevLocalMidUtc, localMidnightUtc)
    ?? new Date(prevLocalMidUtc.getTime() + 18 * 3600000);
  const prevWd = getLocalWeekday(prevSunrise, coords.tz);
  const prevStartHoraIdx = WEEKDAY_HORA_START_IDX[prevWd];
  const prevNightHoraMs = Math.max(1, srMs - prevSunset.getTime()) / 12;

  const horaMidnightToMidnight = Array.from({ length: 24 }, (_, i) => {
    const hStart = midStartMs + i * midHourMs;
    const hEnd = hStart + midHourMs;
    const hMid = (hStart + hEnd) / 2;
    let hMeta;
    if (hMid < srMs) {
      const k = Math.min(11, Math.max(0, Math.floor((hMid - prevSunset.getTime()) / prevNightHoraMs)));
      hMeta = HORA_SEQUENCE[(prevStartHoraIdx + 12 + k) % 7];
    } else if (hMid < ssMs) {
      const k = Math.min(11, Math.max(0, Math.floor((hMid - srMs) / dayHoraMs)));
      hMeta = HORA_SEQUENCE[(startHoraIdx + k) % 7];
    } else {
      const k = Math.min(11, Math.max(0, Math.floor((hMid - ssMs) / nightHoraMs)));
      hMeta = HORA_SEQUENCE[(startHoraIdx + 12 + k) % 7];
    }
    return {
      number: i + 1,
      period: hMid >= srMs && hMid < ssMs ? ('day' as const) : ('night' as const),
      lordHi: hMeta.lordHi,
      lordEn: hMeta.lordEn,
      quality: hMeta.quality,
      purposeHi: hMeta.purposeHi,
      start: formatDualTime(new Date(hStart), sunriseDate, coords.tz, coords.date),
      end: formatDualTime(new Date(hEnd), sunriseDate, coords.tz, coords.date)
    };
  });

  // --- CHOGHADIYA (Day 8 & Night 8) ---
  const choghadiyaDay = DAY_CHOGHADIYA_ORDER[dayOfWeek].map((key, i) => {
    const m = CHOGHADIYA_META[key];
    return {
      number: i + 1,
      key,
      nameHi: m.nameHi,
      nameEn: m.nameEn,
      quality: m.quality,
      meaningHi: m.meaningHi,
      start: formatDualTime(new Date(srMs + i * octantMs), sunriseDate, coords.tz, coords.date),
      end: formatDualTime(new Date(srMs + (i + 1) * octantMs), sunriseDate, coords.tz, coords.date)
    };
  });
  const nightOctMs = nightDurationMs / 8;
  const choghadiyaNight = NIGHT_CHOGHADIYA_ORDER[dayOfWeek].map((key, i) => {
    const m = CHOGHADIYA_META[key];
    return {
      number: i + 1,
      key,
      nameHi: m.nameHi,
      nameEn: m.nameEn,
      quality: m.quality,
      meaningHi: m.meaningHi,
      start: formatDualTime(new Date(ssMs + i * nightOctMs), sunriseDate, coords.tz, coords.date),
      end: formatDualTime(new Date(ssMs + (i + 1) * nightOctMs), sunriseDate, coords.tz, coords.date)
    };
  });

  // --- LAGNA (Eastern Horizon Sidereal Ascendant transitions, sunrise to next sunrise) ---
  const lagnaAtMs = (ms: number) => getSiderealLagnaLon(Astronomy.MakeTime(new Date(ms)), coords.lat, coords.lon);
  const lagnaSegs = findAngleSegments(lagnaAtMs, 30, srMs, nextSrMs, 5 * 60 * 1000, 1);
  const lagnaTransitions = lagnaSegs.map(seg => {
    const meta = LAGNA_META[seg.index];
    return {
      rashiIndex: seg.index,
      rashiHi: meta.rashiHi,
      rashiEn: meta.rashiEn,
      nature: meta.nature,
      swami: meta.swami,
      tatva: meta.tatva,
      start: formatDualTime(seg.startDate, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(seg.endDate, sunriseDate, coords.tz, coords.date)
    };
  });
  const srLagnaDeg = lagnaAtMs(srMs);
  const srLagnaIdx = Math.floor(srLagnaDeg / 30) % 12;

  // --- 9 PLANETS (True Sidereal Longitudes + Real Retrograde Velocity) ---
  const planetBodies = [
    { body: Astronomy.Body.Sun, nameHi: 'सूर्य', nameEn: 'Sun' },
    { body: Astronomy.Body.Moon, nameHi: 'चन्द्रमा', nameEn: 'Moon' },
    { body: Astronomy.Body.Mars, nameHi: 'मंगल', nameEn: 'Mars' },
    { body: Astronomy.Body.Mercury, nameHi: 'बुध', nameEn: 'Mercury' },
    { body: Astronomy.Body.Jupiter, nameHi: 'गुरु', nameEn: 'Jupiter' },
    { body: Astronomy.Body.Venus, nameHi: 'शुक्र', nameEn: 'Venus' },
    { body: Astronomy.Body.Saturn, nameHi: 'शनि', nameEn: 'Saturn' }
  ];

  const planets: PlanetaryPosition[] = planetBodies.map(p => {
    const sid = getBodySiderealLon(p.body, srTime);
    const speed = getBodySiderealSpeed(p.body, srTime);
    const rIdx = Math.floor(sid / 30) % 12;
    const degInRashi = sid % 30;
    const nIdx = Math.floor(sid / NAK_STEP) % 27;
    const nPada = Math.floor(((sid / NAK_STEP) - Math.floor(sid / NAK_STEP)) * 4) + 1;
    return {
      shortHi: PLANET_SHORTS[p.nameEn],
      planetHi: p.nameHi,
      planetEn: p.nameEn,
      siderealLongitude: Number(sid.toFixed(4)),
      rashiIndex: rIdx,
      rashiHi: RASHI_NAMES_HI[rIdx],
      rashiEn: RASHI_NAMES_EN[rIdx],
      degreeInRashi: Number(degInRashi.toFixed(4)),
      degreeStr: formatDegMinSec(degInRashi),
      nakshatraHi: NAKSHATRAS_HI[nIdx],
      pada: nPada,
      speedDegPerDay: Number(speed.toFixed(4)),
      isRetrograde: speed < 0
    };
  });

  // True Rahu & Ketu (with Mean Node also attached)
  const rahuTrueSid = getRahuSiderealLon(srTime, true);
  const rahuMeanSid = norm360(getMeanRahuTropicalLon(srTime) - ayanamshaDeg);
  const rahuSpeed = getRahuSiderealSpeed(srTime, true);
  const ketuTrueSid = norm360(rahuTrueSid + 180);
  const ketuMeanSid = norm360(rahuMeanSid + 180);

  for (const node of [
    { nameHi: 'राहु', nameEn: 'Rahu', sid: rahuTrueSid, meanSid: rahuMeanSid },
    { nameHi: 'केतु', nameEn: 'Ketu', sid: ketuTrueSid, meanSid: ketuMeanSid }
  ]) {
    const rIdx = Math.floor(node.sid / 30) % 12;
    const degInRashi = node.sid % 30;
    const nIdx = Math.floor(node.sid / NAK_STEP) % 27;
    const nPada = Math.floor(((node.sid / NAK_STEP) - Math.floor(node.sid / NAK_STEP)) * 4) + 1;
    planets.push({
      shortHi: PLANET_SHORTS[node.nameEn],
      planetHi: node.nameHi,
      planetEn: node.nameEn,
      siderealLongitude: Number(node.sid.toFixed(4)),
      meanSiderealLongitude: Number(node.meanSid.toFixed(4)),
      rashiIndex: rIdx,
      rashiHi: RASHI_NAMES_HI[rIdx],
      rashiEn: RASHI_NAMES_EN[rIdx],
      degreeInRashi: Number(degInRashi.toFixed(4)),
      degreeStr: formatDegMinSec(degInRashi),
      nakshatraHi: NAKSHATRAS_HI[nIdx],
      pada: nPada,
      speedDegPerDay: Number(rahuSpeed.toFixed(4)),
      isRetrograde: rahuSpeed < 0
    });
  }

  // --- TARABALA & CHANDRABALA ---
  const activeNakIdx = nakshatras[0].index;
  // Auspicious Taras: 2 (Sampat), 4 (Kshema), 6 (Sadhana), 8 (Mitra), 9 (Parama Mitra)
  // From birth nakshatra B to day's nakshatra D: tara = ((D - B + 27) % 9) + 1
  const tarabala: { index: number; nameHi: string; nameEn: string; taraNum: number }[] = [];
  for (let b = 0; b < 27; b++) {
    const taraNum = ((activeNakIdx - b + 27) % 9) + 1;
    if ([2, 4, 6, 8, 9].includes(taraNum)) {
      tarabala.push({
        index: b,
        nameHi: NAKSHATRAS_HI[b],
        nameEn: NAKSHATRAS_EN[b],
        taraNum
      });
    }
  }

  // Auspicious Chandrabala: Moon placed in house {1, 3, 6, 7, 10, 11} from birth Rashi J
  const chandrabala: { rashiIndex: number; nameHi: string; nameEn: string; houseFromBirth: number }[] = [];
  for (const h of [1, 3, 6, 7, 10, 11]) {
    const j = (moonRashiIdx - (h - 1) + 12) % 12;
    chandrabala.push({
      rashiIndex: j,
      nameHi: RASHI_NAMES_HI[j],
      nameEn: RASHI_NAMES_EN[j],
      houseFromBirth: h
    });
  }

  // --- FESTIVALS ---
  const festivals = detectFestivals({
    tithis,
    nakshatras,
    weekday: dayOfWeek,
    amantIndex: samvat.amantIndex,
    purnimantIndex: samvat.purnimantIndex,
    isAdhikMaas: samvat.isAdhikMaas,
    sunRashiAtSunrise: sunRashiIdx,
    sunRashiAtNextSunrise: sunRashiNextSrIdx,
    gregorianDate: coords.date
  });

  // --- EXACT HINDI WHATSAPP / TELEGRAM SHARE MESSAGE ---
  const srDual = formatDualTime(sunriseDate, sunriseDate, coords.tz, coords.date);
  const ssDual = formatDualTime(sunsetDate, sunriseDate, coords.tz, coords.date);
  const mrDual = moonriseDate ? formatDualTime(moonriseDate, sunriseDate, coords.tz, coords.date) : null;
  const msDual = moonsetDate ? formatDualTime(moonsetDate, sunriseDate, coords.tz, coords.date) : null;
  const solarNoonDual = formatDualTime(new Date(srMs + dayDurationMs / 2), sunriseDate, coords.tz, coords.date);
  const nowDate = new Date();
  const nowDual = formatDualTime(nowDate, sunriseDate, coords.tz, coords.date);
  const locDisplay = coords.locationName || `${coords.lat.toFixed(2)}°N, ${coords.lon.toFixed(2)}°E`;

  const dushtText = dushtMuhurta.map(d => `${d.start.standard} से ${d.end.standard}`).join(', ');
  const tithiText = tithis.map(t => `${t.fullNameHi} (${t.end.label} तक)`).join(' | ');
  const nakText = nakshatras.map(n => `${n.nameHi} चरण-${n.pada} (${n.end.label} तक)`).join(' | ');
  const yogaText = yogas.map(y => `${y.nameHi} (${y.end.label} तक)`).join(' | ');
  const karanText = karans.map(k => `${k.nameHi} (${k.end.label} तक)`).join(' | ');
  const festLine = festivals.length > 0 ? `\n🎉 व्रत/त्योहार: ${festivals.map(f => f.nameHi).join(', ')}\n` : '';

  const shareText = `॥ श्री सनातनम् दैनिक पंचांग ॥
📅 दिनांक: ${coords.date} (${weekdayHi})
📍 स्थान: ${locDisplay}
🕰️ विक्रम संवत ${samvat.vikram} (${samvat.vikramSamvatsar}) | शक संवत ${samvat.shaka} | ${samvat.purnimantMaas} मास (${pakshaHi} पक्ष)
🧭 अयन: ${samvat.ayan} | ऋतु: ${samvat.ritu}
${festLine}
☀️ सूर्योदय: ${srDual.standard} | सूर्यास्त: ${ssDual.standard}
⏱️ दिनमान: ${formatDuration(dayDurationMs).standard} (${formatDuration(dayDurationMs).vedic})
🌙 चन्द्रोदय: ${mrDual ? mrDual.standard : 'नहीं'} | चन्द्रास्त: ${msDual ? msDual.standard : 'नहीं'}
🌙 चन्द्र राशि: ${RASHI_NAMES_HI[moonRashiIdx]}${moonRashiChangedToday ? ` (${moonRashiTill.label} तक, बाद में ${moonRashiNext})` : ''}

🔹 तिथि: ${tithiText}
🔹 नक्षत्र: ${nakText}
🔹 योग: ${yogaText}
🔹 करण: ${karanText}

✨ शुभ एवं अशुभ मुहूर्त:
• अभिजीत मुहूर्त: ${abhijit.start.standard} से ${abhijit.end.standard}${wednesdayCaution ? ' (बुधवार वर्ज्य)' : ''}
• राहु काल: ${rahuKaal.start.standard} से ${rahuKaal.end.standard}
• यमगण्ड: ${yamaganda.start.standard} से ${yamaganda.end.standard}
• गुलिक काल: ${gulika.start.standard} से ${gulika.end.standard}
• दुष्टमुहूर्त: ${dushtText}
• कंटक: ${kantaka.start.standard} से ${kantaka.end.standard}
• यमघण्ट: ${yamaghanta.start.standard} से ${yamaghanta.end.standard}
• कुलिक: ${kulika.start.standard} से ${kulika.end.standard}
• कालवेला/अर्द्धयाम: ${kalavela.start.standard} से ${kalavela.end.standard}
• दिशा शूल: ${DISHA_SHOOL_HI[dayOfWeek]} (परिहार: ${DISHA_SHOOL_PARIHAR_HI[dayOfWeek]})

🌟 ताराबल: ${tarabala.map(t => t.nameHi).join(', ')}
🌙 चन्द्रबल: ${chandrabala.map(c => c.nameHi).join(', ')}

🔗 संपूर्ण लाइव पंचांग, चौघड़िया, होरा व लग्न कुंडली देखें:
https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang`;

  return {
    meta: {
      date: coords.date,
      weekday: weekdayEn,
      weekdayHi,
      weekdayIndex: dayOfWeek,
      location: {
        name: locDisplay,
        lat: coords.lat,
        lon: coords.lon,
        tz: coords.tz
      },
      ayanamsha: {
        method: 'Lahiri Chitrapaksha (IAE / SE_SIDM_LAHIRI)',
        decimal: Number(ayanamshaDeg.toFixed(6)),
        meanDecimal: Number(ayanamshaMeanDeg.toFixed(6)),
        formatted: formatDegMinSec(ayanamshaDeg)
      },
      calculationStandard: 'Drik Ganita (VSOP87/ELP2000 via astronomy-engine, True Equinox of Date, Upper Limb + -0.8333° refraction, True Lunar Node)',
      julianDateUT: Number(jdUT.toFixed(6)),
      timezone: coords.tz,
      utcOffset: utcOffsetStr,
      isPolarEdge,
      standardTimeNow: nowDual.standard,
      vedicTimeNow: nowDual.vedic
    },
    sun: {
      sunrise: srDual,
      sunset: ssDual,
      nextSunrise: formatDualTime(nextSunriseDate, sunriseDate, coords.tz, coords.date),
      solarNoon: solarNoonDual,
      dinKaal: formatDuration(dayDurationMs),
      ratriKaal: formatDuration(nightDurationMs),
      suryaRashi: RASHI_NAMES_HI[sunRashiIdx],
      suryaRashiEn: RASHI_NAMES_EN[sunRashiIdx],
      suryaRashiIndex: sunRashiIdx,
      siderealLongitude: Number(sunSidereal.toFixed(4)),
      degreeStr: formatDegMinSec(sunSidereal % 30)
    },
    moon: {
      moonrise: mrDual,
      moonset: msDual,
      moonRashi: RASHI_NAMES_HI[moonRashiIdx],
      moonRashiEn: RASHI_NAMES_EN[moonRashiIdx],
      moonRashiIndex: moonRashiIdx,
      moonRashiTill,
      moonRashiNext,
      moonRashiChangedToday,
      rashiTransitions: moonRashiTransitions,
      siderealLongitude: Number(moonSidereal.toFixed(4)),
      degreeStr: formatDegMinSec(moonSidereal % 30),
      illumination: illuminationPct,
      phaseFraction: Number(phaseFraction.toFixed(4)),
      phaseAngle: Number(moonIllum.phase_angle.toFixed(2)),
      elongation: Number(moonElong.toFixed(2)),
      isWaxing,
      paksha: pakshaHi,
      pakshaEn
    },
    samvat: {
      vikram: samvat.vikram,
      vikramSamvatsar: samvat.vikramSamvatsar,
      shaka: samvat.shaka,
      shakaSamvatsar: samvat.shakaSamvatsar,
      kali: samvat.kali,
      ayan: samvat.ayan,
      ritu: samvat.ritu,
      purnimantMaas: samvat.purnimantMaas,
      amantMaas: samvat.amantMaas,
      sauraMaas: samvat.sauraMaas,
      isAdhikMaas: samvat.isAdhikMaas
    },
    panchang: {
      tithi: tithis,
      nakshatra: nakshatras,
      yoga: yogas,
      karan: karans
    },
    muhurat: {
      abhijit,
      rahuKaal,
      yamaganda,
      gulika,
      dushtMuhurta,
      kantaka,
      yamaghanta,
      kulika,
      kalavela,
      dishaShool: {
        directionHi: DISHA_SHOOL_HI[dayOfWeek],
        pariharHi: DISHA_SHOOL_PARIHAR_HI[dayOfWeek]
      },
      doGhati
    },
    hora: {
      sunriseToSunrise: horaSunriseToSunrise,
      midnightToMidnight: horaMidnightToMidnight
    },
    choghadiya: {
      day: choghadiyaDay,
      night: choghadiyaNight
    },
    lagna: {
      currentLagnaRashi: LAGNA_META[srLagnaIdx].rashiHi,
      currentLagnaRashiEn: LAGNA_META[srLagnaIdx].rashiEn,
      lagnaIndex: srLagnaIdx,
      sunriseDegree: Number(srLagnaDeg.toFixed(4)),
      transitions: lagnaTransitions
    },
    planets,
    bal: {
      tarabala,
      chandrabala
    },
    festivals,
    shareText
  };
}

/**
 * Helper to get reference sunrise date for a timestamp in a given location & tz
 */
function getRefSunriseForEvent(eventDate: Date, lat: number, lon: number, tz: string): { sunriseDate: Date; localDateStr: string } {
  const localDateStr = getLocalDateStr(eventDate, tz);
  const obs = new Astronomy.Observer(lat, lon, 0);
  const m0 = getLocalMidnightUtc(localDateStr, tz);
  const m1 = getLocalMidnightUtc(addDaysToDateStr(localDateStr, 1), tz);
  const sr = findLocalRiseSet(Astronomy.Body.Sun, obs, +1, m0, m1) ?? new Date(m0.getTime() + 6 * 3600000);
  return { sunriseDate: sr, localDateStr };
}

/**
 * REAL Monthly Panchak Scanner:
 * Scans the exact calendar month `[YYYY-MM-01 00:00 local, next month 01 00:00 local]`
 * for Moon sidereal longitude crossing 300° (Dhanishta 3rd pada / Kumbha) to 360°/0° (Revati end / Meena).
 * Classifies Panchak type (`रोग`, `राज`, `अग्नि`, `चोर`, `मृत्यु`, `सामान्य`) by the exact local start weekday.
 */
export function scanPanchak(yearMonth: string, coords: { lat: number; lon: number; tz: string }) {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error(`Invalid month format (expected YYYY-MM): ${yearMonth}`);
  }
  const [y, m] = yearMonth.split('-').map(Number);
  const firstDayStr = `${yearMonth}-01`;
  const nextMonthY = m === 12 ? y + 1 : y;
  const nextMonthM = m === 12 ? 1 : m + 1;
  const nextFirstDayStr = `${nextMonthY}-${String(nextMonthM).padStart(2, '0')}-01`;

  const monthStartMs = getLocalMidnightUtc(firstDayStr, coords.tz).getTime();
  const monthEndMs = getLocalMidnightUtc(nextFirstDayStr, coords.tz).getTime();
  // Pad scan range by ±7 days so Panchak starting before the 1st or ending after month end is fully captured
  const scanStartMs = monthStartMs - 7 * 86400000;
  const scanEndMs = monthEndMs + 7 * 86400000;
  const stepMs = 3 * 3600000; // 3-hour scan step (Moon moves ~1.6° in 3h vs 60° panchak width)

  const inPanchak = (ms: number) => moonSidAtMs(ms) >= 300;
  const intervals: { startDate: Date; endDate: Date }[] = [];
  let activeStart: Date | null = inPanchak(scanStartMs) ? new Date(scanStartMs) : null;
  let prevState = inPanchak(scanStartMs);

  for (let t = scanStartMs + stepMs; t <= scanEndMs; t += stepMs) {
    const currState = inPanchak(t);
    if (!prevState && currState) {
      activeStart = bisectAngleCrossing(moonSidAtMs, 300, t - stepMs, t, 1000);
    } else if (prevState && !currState && activeStart) {
      const endDate = bisectAngleCrossing(moonSidAtMs, 0, t - stepMs, t, 1000);
      intervals.push({ startDate: activeStart, endDate });
      activeStart = null;
    }
    prevState = currState;
  }

  return intervals
    .filter(iv => iv.endDate.getTime() > monthStartMs && iv.startDate.getTime() < monthEndMs)
    .map(iv => {
      const startRef = getRefSunriseForEvent(iv.startDate, coords.lat, coords.lon, coords.tz);
      const endRef = getRefSunriseForEvent(iv.endDate, coords.lat, coords.lon, coords.tz);
      const startWd = getLocalWeekday(iv.startDate, coords.tz);
      const endWd = getLocalWeekday(iv.endDate, coords.tz);
      const pMeta = PANCHAK_BY_WEEKDAY[startWd];
      const durMs = iv.endDate.getTime() - iv.startDate.getTime();
      return {
        type: pMeta.typeHi,
        typeEn: pMeta.typeEn,
        severity: pMeta.severity,
        descriptionHi: pMeta.descriptionHi,
        startDate: startRef.localDateStr,
        startWeekdayHi: WEEKDAYS_HI[startWd],
        startWeekdayEn: WEEKDAYS_EN[startWd],
        start: formatDualTime(iv.startDate, startRef.sunriseDate, coords.tz, startRef.localDateStr),
        endDate: endRef.localDateStr,
        endWeekdayHi: WEEKDAYS_HI[endWd],
        endWeekdayEn: WEEKDAYS_EN[endWd],
        end: formatDualTime(iv.endDate, endRef.sunriseDate, coords.tz, startRef.localDateStr),
        durationHours: Number((durMs / 3600000).toFixed(2)),
        startsInPreviousMonth: iv.startDate.getTime() < monthStartMs,
        endsInNextMonth: iv.endDate.getTime() >= monthEndMs
      };
    });
}

/**
 * REAL Monthly Bhadra (Vishti Karan) Scanner:
 * Scans the exact calendar month for EVERY Vishti Karan half-tithi interval
 * (karan numbers 8, 15, 22, 29, 36, 43, 50, 57 — i.e., every 6° Moon–Sun elongation segment
 * where `getKaranFromNumber(k).isBhadra === true`).
 * Computes exact Bhadra Vaas (`स्वर्ग`, `पाताल`, `मृत्यु`) from Moon's sidereal Rashi at start.
 */
export function scanBhadra(yearMonth: string, coords: { lat: number; lon: number; tz: string }) {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error(`Invalid month format (expected YYYY-MM): ${yearMonth}`);
  }
  const [y, m] = yearMonth.split('-').map(Number);
  const firstDayStr = `${yearMonth}-01`;
  const nextMonthY = m === 12 ? y + 1 : y;
  const nextMonthM = m === 12 ? 1 : m + 1;
  const nextFirstDayStr = `${nextMonthY}-${String(nextMonthM).padStart(2, '0')}-01`;

  const monthStartMs = getLocalMidnightUtc(firstDayStr, coords.tz).getTime();
  const monthEndMs = getLocalMidnightUtc(nextFirstDayStr, coords.tz).getTime();
  const scanStartMs = monthStartMs - 24 * 3600000;
  const scanEndMs = monthEndMs + 24 * 3600000;

  const segs = findAngleSegments(tithiAngleAtMs, 6, scanStartMs, scanEndMs, 60 * 60 * 1000, 1);
  return segs
    .filter(seg => {
      const { isBhadra } = getKaranFromNumber(seg.index + 1);
      return isBhadra && seg.endDate.getTime() > monthStartMs && seg.startDate.getTime() < monthEndMs;
    })
    .map(seg => {
      const startRef = getRefSunriseForEvent(seg.startDate, coords.lat, coords.lon, coords.tz);
      const endRef = getRefSunriseForEvent(seg.endDate, coords.lat, coords.lon, coords.tz);
      const startWd = getLocalWeekday(seg.startDate, coords.tz);
      const endWd = getLocalWeekday(seg.endDate, coords.tz);
      const midMs = Math.round((seg.startDate.getTime() + seg.endDate.getTime()) / 2);
      const moonSidAtStart = moonSidAtMs(seg.startDate.getTime());
      const moonRashiIdx = Math.floor(moonSidAtStart / 30) % 12;
      const tithiIdx = Math.floor(tithiAngleAtMs(midMs) / 12) % 30;
      const pakshaHi = tithiIdx < 15 ? 'शुक्ल' : 'कृष्ण';
      const vaas = getBhadraVaas(moonRashiIdx);
      return {
        date: startRef.localDateStr,
        weekdayHi: WEEKDAYS_HI[startWd],
        weekdayEn: WEEKDAYS_EN[startWd],
        endDate: endRef.localDateStr,
        endWeekdayHi: WEEKDAYS_HI[endWd],
        karanNum: seg.index + 1,
        pakshaHi,
        tithiHi: `${pakshaHi} पक्ष ${TITHIS_HI[tithiIdx]}`,
        moonRashiHi: RASHI_NAMES_HI[moonRashiIdx],
        moonRashiEn: RASHI_NAMES_EN[moonRashiIdx],
        vaas: vaas.vaasHi,
        vaasEn: vaas.vaasEn,
        isAuspicious: vaas.isAuspicious,
        noteHi: vaas.noteHi,
        start: formatDualTime(seg.startDate, startRef.sunriseDate, coords.tz, startRef.localDateStr),
        end: formatDualTime(seg.endDate, endRef.sunriseDate, coords.tz, startRef.localDateStr),
        durationHours: Number(((seg.endDate.getTime() - seg.startDate.getTime()) / 3600000).toFixed(2))
      };
    });
}
