/**
 * High-Precision Astronomical Utilities for Vedic Panchang (Drik Ganita)
 * Powered by `astronomy-engine` (VSOP87/ELP2000-grade geocentric ephemeris)
 * with dynamic Lahiri Chitrapaksha Ayanamsha, nutation & aberration correction.
 */

import * as Astronomy from 'astronomy-engine';

export interface DualTime {
  standard: string;            // e.g. "07:04:20 AM"
  iso: string;                 // Local ISO-8601 with exact timezone offset, e.g. "2026-12-27T07:04:20+05:30"
  utcIso: string;              // UTC ISO-8601
  vedic: string;               // e.g. "14 घटी 32 पल 10 विपल"
  vedicElapsed: string;        // hh:mm:ss elapsed since local sunrise
  elapsedSeconds: number;      // Seconds elapsed since local sunrise (may be negative if before sunrise)
  nextDay: boolean;            // True if timestamp falls on the following local calendar date
  prevDay: boolean;            // True if timestamp falls on the preceding local calendar date
  localDate: string;           // Local YYYY-MM-DD
  label: string;               // Standard time with " (अगले दिन)" if nextDay
}

export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

export function norm180Diff(a: number, b: number): number {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * Dynamic IANA timezone offset in milliseconds (UTC -> Local).
 * Positive for east of Greenwich (e.g. Asia/Kolkata = +19800000), negative for west.
 * Handles DST transitions automatically via Intl.DateTimeFormat.
 */
export function getTzOffsetMs(date: Date, tz: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const parts = dtf.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second);
  return asUtc - date.getTime();
}

export function getLocalDateStr(date: Date, tz: string): string {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return dtf.format(date); // YYYY-MM-DD
}

export function getLocalWeekday(date: Date, tz: string): number {
  const wd = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short'
  }).format(date);
  const map: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6
  };
  return map[wd] ?? 0;
}

/**
 * Returns the exact UTC Date corresponding to local 00:00:00 of `dateStr` (YYYY-MM-DD) in `tz`.
 * Two-pass offset lookup ensures accuracy across DST spring-forward/fall-back boundaries.
 */
export function getLocalMidnightUtc(dateStr: string, tz: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcGuess = Date.UTC(y, m - 1, d, 0, 0, 0);
  const off1 = getTzOffsetMs(new Date(utcGuess), tz);
  const cand1 = new Date(utcGuess - off1);
  const off2 = getTzOffsetMs(cand1, tz);
  return new Date(utcGuess - off2);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function formatLocalIso(date: Date, tz: string): string {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const parts = dtf.formatToParts(date);
  const m: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') m[p.type] = p.value;
  }
  const offsetMin = Math.round(getTzOffsetMs(date, tz) / 60000);
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const oh = String(Math.floor(abs / 60)).padStart(2, '0');
  const om = String(abs % 60).padStart(2, '0');
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}${sign}${oh}:${om}`;
}

export function formatVedicFromSeconds(elapsedSeconds: number): { vedic: string; vedicElapsed: string } {
  const isNeg = elapsedSeconds < 0;
  // For Vedic clock before sunrise, wrap within 60 ghatis (24h = 86400s)
  const modSec = ((elapsedSeconds % 86400) + 86400) % 86400;
  const displaySec = isNeg ? modSec : elapsedSeconds;

  const totalVipals = Math.floor(displaySec / 0.4);
  const ghatis = Math.floor(totalVipals / 3600);
  const remAfterGhati = totalVipals % 3600;
  const pals = Math.floor(remAfterGhati / 60);
  const vipals = remAfterGhati % 60;

  const hh = String(Math.floor(displaySec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((displaySec % 3600) / 60)).padStart(2, '0');
  const ss = String(Math.floor(displaySec % 60)).padStart(2, '0');

  return {
    vedic: `${String(ghatis).padStart(2, '0')} घटी ${String(pals).padStart(2, '0')} पल ${String(vipals).padStart(2, '0')} विपल`,
    vedicElapsed: `${isNeg ? '-' : ''}${hh}:${mm}:${ss}`
  };
}

/**
 * Formats any timestamp into BOTH Standard Local Time and Vedic Ghati/Pal/Vipal Time
 * relative to the local day's sunrise.
 */
export function formatDualTime(
  dateObj: Date,
  sunriseDateObj: Date,
  tz: string,
  baseDateStr: string
): DualTime {
  const standard = dateObj.toLocaleTimeString('en-US', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  const localDate = getLocalDateStr(dateObj, tz);
  const nextDay = localDate > baseDateStr;
  const prevDay = localDate < baseDateStr;
  const iso = formatLocalIso(dateObj, tz);
  const utcIso = dateObj.toISOString();

  const elapsedSeconds = Math.round((dateObj.getTime() - sunriseDateObj.getTime()) / 1000);
  const { vedic, vedicElapsed } = formatVedicFromSeconds(elapsedSeconds);

  const label = nextDay ? `${standard} (अगले दिन)` : prevDay ? `${standard} (पिछले दिन)` : standard;

  return {
    standard,
    iso,
    utcIso,
    vedic,
    vedicElapsed,
    elapsedSeconds,
    nextDay,
    prevDay,
    localDate,
    label
  };
}

export function formatDuration(ms: number): { standard: string; vedic: string } {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const { vedic } = formatVedicFromSeconds(totalSec);
  return {
    standard: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
    vedic
  };
}

export function formatDegMinSec(deg: number): string {
  const d = Math.floor(deg);
  const remM = (deg - d) * 60;
  const m = Math.floor(remM);
  const s = Math.round((remM - m) * 60);
  const mm = s === 60 ? m + 1 : m;
  const ss = s === 60 ? 0 : s;
  const dd = mm === 60 ? d + 1 : d;
  const mmm = mm === 60 ? 0 : mm;
  return `${dd}° ${String(mmm).padStart(2, '0')}' ${String(ss).padStart(2, '0')}"`;
}

/**
 * Validate IANA timezone string cleanly.
 */
export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Dynamic Lahiri Chitrapaksha Ayanamsha (True Equinox of Date).
 * Base value at J2000.0 (2000 Jan 1, 12:00 TT): 23° 51' 25.532" = 23.857092°
 * (IAE Rashtriya Panchang / Swiss Ephemeris SE_SIDM_LAHIRI standard).
 * Uses IAU 1976 Lieske general precession in longitude + exact nutation in longitude (dpsi).
 */
export function getLahiriAyanamsha(time: Astronomy.AstroTime, includeNutation = true): number {
  const T = time.tt / 36525.0; // Julian centuries since J2000.0 TT
  const precArcsec = 5029.0966 * T + 1.11161 * T * T - 0.000113 * T * T * T;
  let ay = 23.857092 + precArcsec / 3600.0;
  if (includeNutation) {
    const tilt = Astronomy.e_tilt(time);
    ay += tilt.dpsi / 3600.0;
  }
  return ay;
}

export function getJulianDateUT(time: Astronomy.AstroTime): number {
  return 2451545.0 + time.ut;
}

/**
 * Apparent tropical ecliptic longitude (True Equinox of Date) for Sun.
 */
export function getSunTropicalLon(time: Astronomy.AstroTime): number {
  return norm360(Astronomy.SunPosition(time).elon);
}

/**
 * Apparent tropical ecliptic longitude (True Equinox of Date) for Moon.
 */
export function getMoonTropicalLon(time: Astronomy.AstroTime): number {
  return norm360(Astronomy.EclipticGeoMoon(time).lon);
}

/**
 * Apparent tropical ecliptic longitude (True Equinox of Date) for any planet
 * with light-time and aberration correction (`GeoVector(..., true)` + `Rotation_EQJ_ECT`).
 */
export function getBodyTropicalLon(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  if (body === Astronomy.Body.Sun) return getSunTropicalLon(time);
  if (body === Astronomy.Body.Moon) return getMoonTropicalLon(time);
  const gv = Astronomy.GeoVector(body, time, true);
  const rot = Astronomy.Rotation_EQJ_ECT(time);
  const vecEct = Astronomy.RotateVector(rot, gv);
  return norm360((Math.atan2(vecEct.y, vecEct.x) * 180) / Math.PI);
}

/**
 * Sidereal (Nirayana, Lahiri Chitrapaksha) longitude of any body.
 */
export function getBodySiderealLon(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  const trop = getBodyTropicalLon(body, time);
  const ay = getLahiriAyanamsha(time, true);
  return norm360(trop - ay);
}

export function getSunSiderealLon(time: Astronomy.AstroTime): number {
  return norm360(getSunTropicalLon(time) - getLahiriAyanamsha(time, true));
}

export function getMoonSiderealLon(time: Astronomy.AstroTime): number {
  return norm360(getMoonTropicalLon(time) - getLahiriAyanamsha(time, true));
}

/**
 * Mean Lunar Ascending Node (Rahu) — Meeus Ch. 47, Eq. 47.7 (True Equinox of Date).
 */
export function getMeanRahuTropicalLon(time: Astronomy.AstroTime): number {
  const T = time.tt / 36525.0;
  const omega =
    125.0445479 -
    1934.1362891 * T +
    0.0020754 * T * T +
    (T * T * T) / 467441.0 -
    (T * T * T * T) / 60616000.0;
  return norm360(omega);
}

/**
 * True Lunar Ascending Node (Rahu) — Meeus Ch. 47 periodic perturbation terms (D, M, M', F).
 * Accurate to ~1 arcminute against JPL/Swiss Ephemeris true node.
 */
export function getTrueRahuTropicalLon(time: Astronomy.AstroTime): number {
  const T = time.tt / 36525.0;
  const D2R = Math.PI / 180;
  const omega = getMeanRahuTropicalLon(time);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T) * D2R;
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * D2R;
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T) * D2R;
  const F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T) * D2R;

  const corr =
    -1.4979 * Math.sin(2 * (D - F)) -
    0.1500 * Math.sin(M) -
    0.1226 * Math.sin(2 * D) +
    0.1176 * Math.sin(2 * F) -
    0.0801 * Math.sin(2 * (Mp - F));

  return norm360(omega + corr);
}

export function getRahuSiderealLon(time: Astronomy.AstroTime, useTrueNode = true): number {
  const trop = useTrueNode ? getTrueRahuTropicalLon(time) : getMeanRahuTropicalLon(time);
  return norm360(trop - getLahiriAyanamsha(time, true));
}

/**
 * Exact instantaneous sidereal speed (deg/day) to determine retrograde motion.
 */
export function getBodySiderealSpeed(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  const dtHours = 1;
  const t1 = Astronomy.MakeTime(new Date(time.date.getTime() - dtHours * 1800000));
  const t2 = Astronomy.MakeTime(new Date(time.date.getTime() + dtHours * 1800000));
  const l1 = getBodySiderealLon(body, t1);
  const l2 = getBodySiderealLon(body, t2);
  return norm180Diff(l2, l1) * (24 / dtHours);
}

export function getRahuSiderealSpeed(time: Astronomy.AstroTime, useTrueNode = true): number {
  const dtHours = 2;
  const t1 = Astronomy.MakeTime(new Date(time.date.getTime() - dtHours * 1800000));
  const t2 = Astronomy.MakeTime(new Date(time.date.getTime() + dtHours * 1800000));
  const l1 = getRahuSiderealLon(t1, useTrueNode);
  const l2 = getRahuSiderealLon(t2, useTrueNode);
  return norm180Diff(l2, l1) * (24 / dtHours);
}

/**
 * Exact Sidereal Lagna (Eastern Horizon Ascendant) using Greenwich Apparent Sidereal Time
 * and true obliquity of date, minus true Lahiri Chitrapaksha ayanamsha.
 */
export function getSiderealLagnaLon(time: Astronomy.AstroTime, latDeg: number, lonDeg: number): number {
  const D2R = Math.PI / 180;
  const gastHours = Astronomy.SiderealTime(time);
  const lastDeg = norm360(gastHours * 15 + lonDeg);
  const theta = lastDeg * D2R;
  const eps = Astronomy.e_tilt(time).tobl * D2R;
  const phi = Math.max(-66.4, Math.min(66.4, latDeg)) * D2R; // Clamp just inside polar circles to prevent singularity

  const y = Math.cos(theta);
  const x = -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  const tropAsc = norm360(Math.atan2(y, x) * (180 / Math.PI));
  return norm360(tropAsc - getLahiriAyanamsha(time, true));
}

/**
 * Generic bisection root-finder for angular crossing events where `fn(ms)` crosses `targetDeg`
 * monotonically inside `[tStartMs, tEndMs]`. Achieves < 1 second accuracy!
 */
export function bisectAngleCrossing(
  fn: (ms: number) => number,
  targetDeg: number,
  tStartMs: number,
  tEndMs: number,
  precisionMs = 1000
): Date {
  let lo = tStartMs;
  let hi = tEndMs;
  const dLo0 = norm180Diff(fn(lo), targetDeg);

  while (hi - lo > precisionMs) {
    const mid = Math.floor((lo + hi) / 2);
    const dMid = norm180Diff(fn(mid), targetDeg);
    if ((dLo0 <= 0 && dMid <= 0) || (dLo0 > 0 && dMid > 0)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return new Date(Math.round((lo + hi) / 2));
}

/**
 * Finds all segment transitions of an angle function across `[windowStartMs, windowEndMs]`.
 * Each segment represents `index = floor(norm360(fn(t)) / stepDeg)`.
 */
export function findAngleSegments(
  fn: (ms: number) => number,
  stepDeg: number,
  windowStartMs: number,
  windowEndMs: number,
  sampleStepMs = 15 * 60 * 1000, // 15-min scan step
  direction: 1 | -1 = 1
): { index: number; startDate: Date; endDate: Date; clippedStart: boolean; clippedEnd: boolean }[] {
  const numSteps = Math.round(360 / stepDeg);
  const segIndex = (ms: number) => Math.floor(norm360(fn(ms)) / stepDeg) % numSteps;

  const boundaries: { time: Date; newIndex: number }[] = [];
  let prevMs = windowStartMs;
  let prevIdx = segIndex(prevMs);

  for (let t = windowStartMs + sampleStepMs; t <= windowEndMs + sampleStepMs; t += sampleStepMs) {
    const currMs = Math.min(t, windowEndMs);
    const currIdx = segIndex(currMs);
    if (currIdx !== prevIdx) {
      // Handle rare possibility of multiple boundaries inside one step? (Not possible for 15-min step vs >= 6° moon/sun/lagna)
      const targetAngle = direction === 1
        ? norm360(currIdx * stepDeg)
        : norm360(prevIdx * stepDeg);
      const crossDate = bisectAngleCrossing(fn, targetAngle, prevMs, currMs, 1000);
      boundaries.push({ time: crossDate, newIndex: currIdx });
      prevIdx = currIdx;
    }
    prevMs = currMs;
    if (currMs === windowEndMs) break;
  }

  const results: { index: number; startDate: Date; endDate: Date; clippedStart: boolean; clippedEnd: boolean }[] = [];
  let segStart = new Date(windowStartMs);
  let activeIdx = segIndex(windowStartMs);
  let clippedStart = true;

  for (const b of boundaries) {
    results.push({
      index: activeIdx,
      startDate: segStart,
      endDate: b.time,
      clippedStart,
      clippedEnd: false
    });
    segStart = b.time;
    activeIdx = b.newIndex;
    clippedStart = false;
  }

  results.push({
    index: activeIdx,
    startDate: segStart,
    endDate: new Date(windowEndMs),
    clippedStart,
    clippedEnd: true
  });

  return results;
}

/**
 * Finds the exact start time of a segment BEFORE `windowStartMs` (looking back up to `maxLookbackMs`),
 * so the API always returns TRUE start times for Tithi/Nakshatra/Yoga/Karan active at sunrise.
 */
export function findSegmentStartBefore(
  fn: (ms: number) => number,
  stepDeg: number,
  windowStartMs: number,
  maxLookbackMs = 30 * 3600 * 1000,
  sampleStepMs = 20 * 60 * 1000
): Date {
  const numSteps = Math.round(360 / stepDeg);
  const segIndex = (ms: number) => Math.floor(norm360(fn(ms)) / stepDeg) % numSteps;
  const activeIdx = segIndex(windowStartMs);
  const targetAngle = norm360(activeIdx * stepDeg);

  let currMs = windowStartMs;
  const minMs = windowStartMs - maxLookbackMs;
  while (currMs > minMs) {
    const prevMs = Math.max(minMs, currMs - sampleStepMs);
    if (segIndex(prevMs) !== activeIdx) {
      return bisectAngleCrossing(fn, targetAngle, prevMs, currMs, 1000);
    }
    currMs = prevMs;
  }
  return new Date(minMs);
}

/**
 * Finds the exact end time of a segment AFTER `windowEndMs` (looking ahead up to `maxLookaheadMs`).
 */
export function findSegmentEndAfter(
  fn: (ms: number) => number,
  stepDeg: number,
  windowEndMs: number,
  maxLookaheadMs = 30 * 3600 * 1000,
  sampleStepMs = 20 * 60 * 1000
): Date {
  const numSteps = Math.round(360 / stepDeg);
  const segIndex = (ms: number) => Math.floor(norm360(fn(ms)) / stepDeg) % numSteps;
  const activeIdx = segIndex(windowEndMs);
  const targetAngle = norm360(((activeIdx + 1) % numSteps) * stepDeg);

  let currMs = windowEndMs;
  const maxMs = windowEndMs + maxLookaheadMs;
  while (currMs < maxMs) {
    const nextMs = Math.min(maxMs, currMs + sampleStepMs);
    if (segIndex(nextMs) !== activeIdx) {
      return bisectAngleCrossing(fn, targetAngle, currMs, nextMs, 1000);
    }
    currMs = nextMs;
  }
  return new Date(maxMs);
}

/**
 * Exact local Sunrise & Sunset (upper limb + atmospheric refraction -0.8333° via Astronomy.SearchRiseSet).
 * Searches strictly within the local calendar day `[localMidnightUTC, localNextMidnightUTC)`.
 * Handles polar day / polar night gracefully without crashing or returning fake clocks.
 */
export function findLocalRiseSet(
  body: Astronomy.Body,
  observer: Astronomy.Observer,
  direction: 1 | -1,
  localMidnightUtc: Date,
  localNextMidnightUtc: Date
): Date | null {
  const windowDays = (localNextMidnightUtc.getTime() - localMidnightUtc.getTime()) / 86400000;
  // Slightly widen search start by 1 minute so events right at 00:00 are not skipped
  const searchStart = Astronomy.MakeTime(new Date(localMidnightUtc.getTime() - 60000));
  const res = Astronomy.SearchRiseSet(body, observer, direction, searchStart, windowDays + 0.02);
  if (!res) return null;
  const ms = res.date.getTime();
  if (ms >= localMidnightUtc.getTime() && ms < localNextMidnightUtc.getTime()) {
    return res.date;
  }
  return null;
}

export function getKaranFromNumber(karanNum1To60: number): { karanIndex: number; isBhadra: boolean } {
  // 1 = Kimstughna (10)
  // 2..57 = 8 cycles of 7 movable karans (0..6, where 6 = Vishti/Bhadra)
  // 58 = Shakuni (7), 59 = Chatushpada (8), 60 = Naga (9)
  if (karanNum1To60 === 1) return { karanIndex: 10, isBhadra: false };
  if (karanNum1To60 === 58) return { karanIndex: 7, isBhadra: false };
  if (karanNum1To60 === 59) return { karanIndex: 8, isBhadra: false };
  if (karanNum1To60 === 60) return { karanIndex: 9, isBhadra: false };
  const movableIdx = (karanNum1To60 - 2) % 7;
  return { karanIndex: movableIdx, isBhadra: movableIdx === 6 };
}
