// server.ts
import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// src/routes/panchangRoutes.ts
import { Router } from "express";

// src/engine/panchangEngine.ts
import * as Astronomy2 from "astronomy-engine";

// src/engine/astronomy.ts
import * as Astronomy from "astronomy-engine";
function norm360(deg) {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}
function norm180Diff(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
function getTzOffsetMs(date, tz) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const parts = dtf.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second);
  return asUtc - date.getTime();
}
function getLocalDateStr(date, tz) {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return dtf.format(date);
}
function getLocalWeekday(date, tz) {
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short"
  }).format(date);
  const map = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };
  return map[wd] ?? 0;
}
function getLocalMidnightUtc(dateStr, tz) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utcGuess = Date.UTC(y, m - 1, d, 0, 0, 0);
  const off1 = getTzOffsetMs(new Date(utcGuess), tz);
  const cand1 = new Date(utcGuess - off1);
  const off2 = getTzOffsetMs(cand1, tz);
  return new Date(utcGuess - off2);
}
function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}
function formatLocalIso(date, tz) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const parts = dtf.formatToParts(date);
  const m = {};
  for (const p of parts) {
    if (p.type !== "literal") m[p.type] = p.value;
  }
  const offsetMin = Math.round(getTzOffsetMs(date, tz) / 6e4);
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const oh = String(Math.floor(abs / 60)).padStart(2, "0");
  const om = String(abs % 60).padStart(2, "0");
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}${sign}${oh}:${om}`;
}
function formatVedicFromSeconds(elapsedSeconds) {
  const isNeg = elapsedSeconds < 0;
  const modSec = (elapsedSeconds % 86400 + 86400) % 86400;
  const displaySec = isNeg ? modSec : elapsedSeconds;
  const totalVipals = Math.floor(displaySec / 0.4);
  const ghatis = Math.floor(totalVipals / 3600);
  const remAfterGhati = totalVipals % 3600;
  const pals = Math.floor(remAfterGhati / 60);
  const vipals = remAfterGhati % 60;
  const hh = String(Math.floor(displaySec / 3600)).padStart(2, "0");
  const mm = String(Math.floor(displaySec % 3600 / 60)).padStart(2, "0");
  const ss = String(Math.floor(displaySec % 60)).padStart(2, "0");
  return {
    vedic: `${String(ghatis).padStart(2, "0")} \u0918\u091F\u0940 ${String(pals).padStart(2, "0")} \u092A\u0932 ${String(vipals).padStart(2, "0")} \u0935\u093F\u092A\u0932`,
    vedicElapsed: `${isNeg ? "-" : ""}${hh}:${mm}:${ss}`
  };
}
function formatDualTime(dateObj, sunriseDateObj, tz, baseDateStr) {
  const standard = dateObj.toLocaleTimeString("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  const localDate = getLocalDateStr(dateObj, tz);
  const nextDay = localDate > baseDateStr;
  const prevDay = localDate < baseDateStr;
  const iso = formatLocalIso(dateObj, tz);
  const utcIso = dateObj.toISOString();
  const elapsedSeconds = Math.round((dateObj.getTime() - sunriseDateObj.getTime()) / 1e3);
  const { vedic, vedicElapsed } = formatVedicFromSeconds(elapsedSeconds);
  const label = nextDay ? `${standard} (\u0905\u0917\u0932\u0947 \u0926\u093F\u0928)` : prevDay ? `${standard} (\u092A\u093F\u091B\u0932\u0947 \u0926\u093F\u0928)` : standard;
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
function formatDuration(ms) {
  const totalSec = Math.max(0, Math.round(ms / 1e3));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor(totalSec % 3600 / 60);
  const s = totalSec % 60;
  const { vedic } = formatVedicFromSeconds(totalSec);
  return {
    standard: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
    vedic
  };
}
function formatDegMinSec(deg) {
  const d = Math.floor(deg);
  const remM = (deg - d) * 60;
  const m = Math.floor(remM);
  const s = Math.round((remM - m) * 60);
  const mm = s === 60 ? m + 1 : m;
  const ss = s === 60 ? 0 : s;
  const dd = mm === 60 ? d + 1 : d;
  const mmm = mm === 60 ? 0 : mm;
  return `${dd}\xB0 ${String(mmm).padStart(2, "0")}' ${String(ss).padStart(2, "0")}"`;
}
function isValidTimezone(tz) {
  try {
    Intl.DateTimeFormat(void 0, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
function getLahiriAyanamsha(time, includeNutation = true) {
  const T = time.tt / 36525;
  const precArcsec = 5029.0966 * T + 1.11161 * T * T - 113e-6 * T * T * T;
  let ay = 23.857092 + precArcsec / 3600;
  if (includeNutation) {
    const tilt = Astronomy.e_tilt(time);
    ay += tilt.dpsi / 3600;
  }
  return ay;
}
function getJulianDateUT(time) {
  return 2451545 + time.ut;
}
function getSunTropicalLon(time) {
  return norm360(Astronomy.SunPosition(time).elon);
}
function getMoonTropicalLon(time) {
  return norm360(Astronomy.EclipticGeoMoon(time).lon);
}
function getBodyTropicalLon(body, time) {
  if (body === Astronomy.Body.Sun) return getSunTropicalLon(time);
  if (body === Astronomy.Body.Moon) return getMoonTropicalLon(time);
  const gv = Astronomy.GeoVector(body, time, true);
  const rot = Astronomy.Rotation_EQJ_ECT(time);
  const vecEct = Astronomy.RotateVector(rot, gv);
  return norm360(Math.atan2(vecEct.y, vecEct.x) * 180 / Math.PI);
}
function getBodySiderealLon(body, time) {
  const trop = getBodyTropicalLon(body, time);
  const ay = getLahiriAyanamsha(time, true);
  return norm360(trop - ay);
}
function getSunSiderealLon(time) {
  return norm360(getSunTropicalLon(time) - getLahiriAyanamsha(time, true));
}
function getMoonSiderealLon(time) {
  return norm360(getMoonTropicalLon(time) - getLahiriAyanamsha(time, true));
}
function getMeanRahuTropicalLon(time) {
  const T = time.tt / 36525;
  const omega = 125.0445479 - 1934.1362891 * T + 20754e-7 * T * T + T * T * T / 467441 - T * T * T * T / 60616e3;
  return norm360(omega);
}
function getTrueRahuTropicalLon(time) {
  const T = time.tt / 36525;
  const D2R = Math.PI / 180;
  const omega = getMeanRahuTropicalLon(time);
  const D = norm360(297.8501921 + 445267.1114034 * T - 18819e-7 * T * T) * D2R;
  const M = norm360(357.5291092 + 35999.0502909 * T - 1536e-7 * T * T) * D2R;
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 87414e-7 * T * T) * D2R;
  const F = norm360(93.272095 + 483202.0175233 * T - 36539e-7 * T * T) * D2R;
  const corr = -1.4979 * Math.sin(2 * (D - F)) - 0.15 * Math.sin(M) - 0.1226 * Math.sin(2 * D) + 0.1176 * Math.sin(2 * F) - 0.0801 * Math.sin(2 * (Mp - F));
  return norm360(omega + corr);
}
function getRahuSiderealLon(time, useTrueNode = true) {
  const trop = useTrueNode ? getTrueRahuTropicalLon(time) : getMeanRahuTropicalLon(time);
  return norm360(trop - getLahiriAyanamsha(time, true));
}
function getBodySiderealSpeed(body, time) {
  const dtHours = 1;
  const t1 = Astronomy.MakeTime(new Date(time.date.getTime() - dtHours * 18e5));
  const t2 = Astronomy.MakeTime(new Date(time.date.getTime() + dtHours * 18e5));
  const l1 = getBodySiderealLon(body, t1);
  const l2 = getBodySiderealLon(body, t2);
  return norm180Diff(l2, l1) * (24 / dtHours);
}
function getRahuSiderealSpeed(time, useTrueNode = true) {
  const dtHours = 2;
  const t1 = Astronomy.MakeTime(new Date(time.date.getTime() - dtHours * 18e5));
  const t2 = Astronomy.MakeTime(new Date(time.date.getTime() + dtHours * 18e5));
  const l1 = getRahuSiderealLon(t1, useTrueNode);
  const l2 = getRahuSiderealLon(t2, useTrueNode);
  return norm180Diff(l2, l1) * (24 / dtHours);
}
function getSiderealLagnaLon(time, latDeg, lonDeg) {
  const D2R = Math.PI / 180;
  const gastHours = Astronomy.SiderealTime(time);
  const lastDeg = norm360(gastHours * 15 + lonDeg);
  const theta = lastDeg * D2R;
  const eps = Astronomy.e_tilt(time).tobl * D2R;
  const phi = Math.max(-66.4, Math.min(66.4, latDeg)) * D2R;
  const y = Math.cos(theta);
  const x = -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  const tropAsc = norm360(Math.atan2(y, x) * (180 / Math.PI));
  return norm360(tropAsc - getLahiriAyanamsha(time, true));
}
function bisectAngleCrossing(fn, targetDeg, tStartMs, tEndMs, precisionMs = 1e3) {
  let lo = tStartMs;
  let hi = tEndMs;
  const dLo0 = norm180Diff(fn(lo), targetDeg);
  while (hi - lo > precisionMs) {
    const mid = Math.floor((lo + hi) / 2);
    const dMid = norm180Diff(fn(mid), targetDeg);
    if (dLo0 <= 0 && dMid <= 0 || dLo0 > 0 && dMid > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return new Date(Math.round((lo + hi) / 2));
}
function findAngleSegments(fn, stepDeg, windowStartMs, windowEndMs, sampleStepMs = 15 * 60 * 1e3, direction = 1) {
  const numSteps = Math.round(360 / stepDeg);
  const segIndex = (ms) => Math.floor(norm360(fn(ms)) / stepDeg) % numSteps;
  const boundaries = [];
  let prevMs = windowStartMs;
  let prevIdx = segIndex(prevMs);
  for (let t = windowStartMs + sampleStepMs; t <= windowEndMs + sampleStepMs; t += sampleStepMs) {
    const currMs = Math.min(t, windowEndMs);
    const currIdx = segIndex(currMs);
    if (currIdx !== prevIdx) {
      const targetAngle = direction === 1 ? norm360(currIdx * stepDeg) : norm360(prevIdx * stepDeg);
      const crossDate = bisectAngleCrossing(fn, targetAngle, prevMs, currMs, 1e3);
      boundaries.push({ time: crossDate, newIndex: currIdx });
      prevIdx = currIdx;
    }
    prevMs = currMs;
    if (currMs === windowEndMs) break;
  }
  const results = [];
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
function findSegmentStartBefore(fn, stepDeg, windowStartMs, maxLookbackMs = 30 * 3600 * 1e3, sampleStepMs = 20 * 60 * 1e3) {
  const numSteps = Math.round(360 / stepDeg);
  const segIndex = (ms) => Math.floor(norm360(fn(ms)) / stepDeg) % numSteps;
  const activeIdx = segIndex(windowStartMs);
  const targetAngle = norm360(activeIdx * stepDeg);
  let currMs = windowStartMs;
  const minMs = windowStartMs - maxLookbackMs;
  while (currMs > minMs) {
    const prevMs = Math.max(minMs, currMs - sampleStepMs);
    if (segIndex(prevMs) !== activeIdx) {
      return bisectAngleCrossing(fn, targetAngle, prevMs, currMs, 1e3);
    }
    currMs = prevMs;
  }
  return new Date(minMs);
}
function findSegmentEndAfter(fn, stepDeg, windowEndMs, maxLookaheadMs = 30 * 3600 * 1e3, sampleStepMs = 20 * 60 * 1e3) {
  const numSteps = Math.round(360 / stepDeg);
  const segIndex = (ms) => Math.floor(norm360(fn(ms)) / stepDeg) % numSteps;
  const activeIdx = segIndex(windowEndMs);
  const targetAngle = norm360((activeIdx + 1) % numSteps * stepDeg);
  let currMs = windowEndMs;
  const maxMs = windowEndMs + maxLookaheadMs;
  while (currMs < maxMs) {
    const nextMs = Math.min(maxMs, currMs + sampleStepMs);
    if (segIndex(nextMs) !== activeIdx) {
      return bisectAngleCrossing(fn, targetAngle, currMs, nextMs, 1e3);
    }
    currMs = nextMs;
  }
  return new Date(maxMs);
}
function findLocalRiseSet(body, observer, direction, localMidnightUtc, localNextMidnightUtc) {
  const windowDays = (localNextMidnightUtc.getTime() - localMidnightUtc.getTime()) / 864e5;
  const searchStart = Astronomy.MakeTime(new Date(localMidnightUtc.getTime() - 6e4));
  const res = Astronomy.SearchRiseSet(body, observer, direction, searchStart, windowDays + 0.02);
  if (!res) return null;
  const ms = res.date.getTime();
  if (ms >= localMidnightUtc.getTime() && ms < localNextMidnightUtc.getTime()) {
    return res.date;
  }
  return null;
}
function getKaranFromNumber(karanNum1To60) {
  if (karanNum1To60 === 1) return { karanIndex: 10, isBhadra: false };
  if (karanNum1To60 === 58) return { karanIndex: 7, isBhadra: false };
  if (karanNum1To60 === 59) return { karanIndex: 8, isBhadra: false };
  if (karanNum1To60 === 60) return { karanIndex: 9, isBhadra: false };
  const movableIdx = (karanNum1To60 - 2) % 7;
  return { karanIndex: movableIdx, isBhadra: movableIdx === 6 };
}

// src/engine/constants.ts
var RASHI_NAMES_HI = [
  "\u092E\u0947\u0937",
  "\u0935\u0943\u0937\u092D",
  "\u092E\u093F\u0925\u0941\u0928",
  "\u0915\u0930\u094D\u0915",
  "\u0938\u093F\u0902\u0939",
  "\u0915\u0928\u094D\u092F\u093E",
  "\u0924\u0941\u0932\u093E",
  "\u0935\u0943\u0936\u094D\u091A\u093F\u0915",
  "\u0927\u0928\u0941",
  "\u092E\u0915\u0930",
  "\u0915\u0941\u0902\u092D",
  "\u092E\u0940\u0928"
];
var RASHI_NAMES_EN = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces"
];
var LAGNA_META = [
  { rashiHi: "\u092E\u0947\u0937", rashiEn: "Aries", nature: "\u091A\u0930", swami: "\u092E\u0902\u0917\u0932", tatva: "\u0905\u0917\u094D\u0928\u093F" },
  { rashiHi: "\u0935\u0943\u0937\u092D", rashiEn: "Taurus", nature: "\u0938\u094D\u0925\u093F\u0930", swami: "\u0936\u0941\u0915\u094D\u0930", tatva: "\u092A\u0943\u0925\u094D\u0935\u0940" },
  { rashiHi: "\u092E\u093F\u0925\u0941\u0928", rashiEn: "Gemini", nature: "\u0926\u094D\u0935\u093F\u0938\u094D\u0935\u092D\u093E\u0935", swami: "\u092C\u0941\u0927", tatva: "\u0935\u093E\u092F\u0941" },
  { rashiHi: "\u0915\u0930\u094D\u0915", rashiEn: "Cancer", nature: "\u091A\u0930", swami: "\u091A\u0928\u094D\u0926\u094D\u0930\u092E\u093E", tatva: "\u091C\u0932" },
  { rashiHi: "\u0938\u093F\u0902\u0939", rashiEn: "Leo", nature: "\u0938\u094D\u0925\u093F\u0930", swami: "\u0938\u0942\u0930\u094D\u092F", tatva: "\u0905\u0917\u094D\u0928\u093F" },
  { rashiHi: "\u0915\u0928\u094D\u092F\u093E", rashiEn: "Virgo", nature: "\u0926\u094D\u0935\u093F\u0938\u094D\u0935\u092D\u093E\u0935", swami: "\u092C\u0941\u0927", tatva: "\u092A\u0943\u0925\u094D\u0935\u0940" },
  { rashiHi: "\u0924\u0941\u0932\u093E", rashiEn: "Libra", nature: "\u091A\u0930", swami: "\u0936\u0941\u0915\u094D\u0930", tatva: "\u0935\u093E\u092F\u0941" },
  { rashiHi: "\u0935\u0943\u0936\u094D\u091A\u093F\u0915", rashiEn: "Scorpio", nature: "\u0938\u094D\u0925\u093F\u0930", swami: "\u092E\u0902\u0917\u0932", tatva: "\u091C\u0932" },
  { rashiHi: "\u0927\u0928\u0941", rashiEn: "Sagittarius", nature: "\u0926\u094D\u0935\u093F\u0938\u094D\u0935\u092D\u093E\u0935", swami: "\u0917\u0941\u0930\u0941", tatva: "\u0905\u0917\u094D\u0928\u093F" },
  { rashiHi: "\u092E\u0915\u0930", rashiEn: "Capricorn", nature: "\u091A\u0930", swami: "\u0936\u0928\u093F", tatva: "\u092A\u0943\u0925\u094D\u0935\u0940" },
  { rashiHi: "\u0915\u0941\u0902\u092D", rashiEn: "Aquarius", nature: "\u0938\u094D\u0925\u093F\u0930", swami: "\u0936\u0928\u093F", tatva: "\u0935\u093E\u092F\u0941" },
  { rashiHi: "\u092E\u0940\u0928", rashiEn: "Pisces", nature: "\u0926\u094D\u0935\u093F\u0938\u094D\u0935\u092D\u093E\u0935", swami: "\u0917\u0941\u0930\u0941", tatva: "\u091C\u0932" }
];
var NAKSHATRAS_HI = [
  "\u0905\u0936\u094D\u0935\u093F\u0928\u0940",
  "\u092D\u0930\u0923\u0940",
  "\u0915\u0943\u0924\u094D\u0924\u093F\u0915\u093E",
  "\u0930\u094B\u0939\u093F\u0923\u0940",
  "\u092E\u0943\u0917\u0936\u093F\u0930\u093E",
  "\u0906\u0930\u094D\u0926\u094D\u0930\u093E",
  "\u092A\u0941\u0928\u0930\u094D\u0935\u0938\u0941",
  "\u092A\u0941\u0937\u094D\u092F",
  "\u0906\u0936\u094D\u0932\u0947\u0937\u093E",
  "\u092E\u0918\u093E",
  "\u092A\u0942\u0930\u094D\u0935\u093E \u092B\u093E\u0932\u094D\u0917\u0941\u0928\u0940",
  "\u0909\u0924\u094D\u0924\u0930\u093E \u092B\u093E\u0932\u094D\u0917\u0941\u0928\u0940",
  "\u0939\u0938\u094D\u0924",
  "\u091A\u093F\u0924\u094D\u0930\u093E",
  "\u0938\u094D\u0935\u093E\u0924\u093F",
  "\u0935\u093F\u0936\u093E\u0916\u093E",
  "\u0905\u0928\u0941\u0930\u093E\u0927\u093E",
  "\u091C\u094D\u092F\u0947\u0937\u094D\u0920\u093E",
  "\u092E\u0942\u0932",
  "\u092A\u0942\u0930\u094D\u0935\u093E\u0937\u093E\u0922\u093C\u093E",
  "\u0909\u0924\u094D\u0924\u0930\u093E\u0937\u093E\u0922\u093C\u093E",
  "\u0936\u094D\u0930\u0935\u0923",
  "\u0927\u0928\u093F\u0937\u094D\u0920\u093E",
  "\u0936\u0924\u092D\u093F\u0937\u093E",
  "\u092A\u0942\u0930\u094D\u0935\u093E\u092D\u093E\u0926\u094D\u0930\u092A\u0926",
  "\u0909\u0924\u094D\u0924\u0930\u093E\u092D\u093E\u0926\u094D\u0930\u092A\u0926",
  "\u0930\u0947\u0935\u0924\u0940"
];
var NAKSHATRAS_EN = [
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishta",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati"
];
var NAKSHATRA_LORDS_HI = [
  "\u0915\u0947\u0924\u0941",
  "\u0936\u0941\u0915\u094D\u0930",
  "\u0938\u0942\u0930\u094D\u092F",
  "\u091A\u0928\u094D\u0926\u094D\u0930\u092E\u093E",
  "\u092E\u0902\u0917\u0932",
  "\u0930\u093E\u0939\u0941",
  "\u0917\u0941\u0930\u0941",
  "\u0936\u0928\u093F",
  "\u092C\u0941\u0927",
  "\u0915\u0947\u0924\u0941",
  "\u0936\u0941\u0915\u094D\u0930",
  "\u0938\u0942\u0930\u094D\u092F",
  "\u091A\u0928\u094D\u0926\u094D\u0930\u092E\u093E",
  "\u092E\u0902\u0917\u0932",
  "\u0930\u093E\u0939\u0941",
  "\u0917\u0941\u0930\u0941",
  "\u0936\u0928\u093F",
  "\u092C\u0941\u0927",
  "\u0915\u0947\u0924\u0941",
  "\u0936\u0941\u0915\u094D\u0930",
  "\u0938\u0942\u0930\u094D\u092F",
  "\u091A\u0928\u094D\u0926\u094D\u0930\u092E\u093E",
  "\u092E\u0902\u0917\u0932",
  "\u0930\u093E\u0939\u0941",
  "\u0917\u0941\u0930\u0941",
  "\u0936\u0928\u093F",
  "\u092C\u0941\u0927"
];
var TITHIS_HI = [
  "\u092A\u094D\u0930\u0924\u093F\u092A\u0926\u093E",
  "\u0926\u094D\u0935\u093F\u0924\u0940\u092F\u093E",
  "\u0924\u0943\u0924\u0940\u092F\u093E",
  "\u091A\u0924\u0941\u0930\u094D\u0925\u0940",
  "\u092A\u091E\u094D\u091A\u092E\u0940",
  "\u0937\u0937\u094D\u0920\u0940",
  "\u0938\u092A\u094D\u0924\u092E\u0940",
  "\u0905\u0937\u094D\u091F\u092E\u0940",
  "\u0928\u0935\u092E\u0940",
  "\u0926\u0936\u092E\u0940",
  "\u090F\u0915\u093E\u0926\u0936\u0940",
  "\u0926\u094D\u0935\u093E\u0926\u0936\u0940",
  "\u0924\u094D\u0930\u092F\u094B\u0926\u0936\u0940",
  "\u091A\u0924\u0941\u0930\u094D\u0926\u0936\u0940",
  "\u092A\u0942\u0930\u094D\u0923\u093F\u092E\u093E",
  "\u092A\u094D\u0930\u0924\u093F\u092A\u0926\u093E",
  "\u0926\u094D\u0935\u093F\u0924\u0940\u092F\u093E",
  "\u0924\u0943\u0924\u0940\u092F\u093E",
  "\u091A\u0924\u0941\u0930\u094D\u0925\u0940",
  "\u092A\u091E\u094D\u091A\u092E\u0940",
  "\u0937\u0937\u094D\u0920\u0940",
  "\u0938\u092A\u094D\u0924\u092E\u0940",
  "\u0905\u0937\u094D\u091F\u092E\u0940",
  "\u0928\u0935\u092E\u0940",
  "\u0926\u0936\u092E\u0940",
  "\u090F\u0915\u093E\u0926\u0936\u0940",
  "\u0926\u094D\u0935\u093E\u0926\u0936\u0940",
  "\u0924\u094D\u0930\u092F\u094B\u0926\u0936\u0940",
  "\u091A\u0924\u0941\u0930\u094D\u0926\u0936\u0940",
  "\u0905\u092E\u093E\u0935\u0938\u094D\u092F\u093E"
];
var TITHIS_EN = [
  "Pratipada",
  "Dwitiya",
  "Tritiya",
  "Chaturthi",
  "Panchami",
  "Shashthi",
  "Saptami",
  "Ashtami",
  "Navami",
  "Dashami",
  "Ekadashi",
  "Dwadashi",
  "Trayodashi",
  "Chaturdashi",
  "Purnima",
  "Pratipada",
  "Dwitiya",
  "Tritiya",
  "Chaturthi",
  "Panchami",
  "Shashthi",
  "Saptami",
  "Ashtami",
  "Navami",
  "Dashami",
  "Ekadashi",
  "Dwadashi",
  "Trayodashi",
  "Chaturdashi",
  "Amavasya"
];
var YOGAS_HI = [
  "\u0935\u093F\u0937\u094D\u0915\u092E\u094D\u092D",
  "\u092A\u094D\u0930\u0940\u0924\u093F",
  "\u0906\u092F\u0941\u0937\u094D\u092E\u093E\u0928",
  "\u0938\u094C\u092D\u093E\u0917\u094D\u092F",
  "\u0936\u094B\u092D\u0928",
  "\u0905\u0924\u093F\u0917\u0923\u094D\u0921",
  "\u0938\u0941\u0915\u0930\u094D\u092E\u093E",
  "\u0927\u0943\u0924\u093F",
  "\u0936\u0942\u0932",
  "\u0917\u0923\u094D\u0921",
  "\u0935\u0943\u0926\u094D\u0927\u093F",
  "\u0927\u094D\u0930\u0941\u0935",
  "\u0935\u094D\u092F\u093E\u0918\u093E\u0924",
  "\u0939\u0930\u094D\u0937\u0923",
  "\u0935\u091C\u094D\u0930",
  "\u0938\u093F\u0926\u094D\u0927\u093F",
  "\u0935\u094D\u092F\u0924\u0940\u092A\u093E\u0924",
  "\u0935\u0930\u0940\u092F\u093E\u0928",
  "\u092A\u0930\u093F\u0918",
  "\u0936\u093F\u0935",
  "\u0938\u093F\u0926\u094D\u0927",
  "\u0938\u093E\u0927\u094D\u092F",
  "\u0936\u0941\u092D",
  "\u0936\u0941\u0915\u094D\u0932",
  "\u092C\u094D\u0930\u0939\u094D\u092E",
  "\u0910\u0928\u094D\u0926\u094D\u0930",
  "\u0935\u0948\u0927\u0943\u0924\u093F"
];
var YOGAS_EN = [
  "Vishkambha",
  "Priti",
  "Ayushman",
  "Saubhagya",
  "Shobhana",
  "Atiganda",
  "Sukarma",
  "Dhriti",
  "Shula",
  "Ganda",
  "Vriddhi",
  "Dhruva",
  "Vyaghata",
  "Harshana",
  "Vajra",
  "Siddhi",
  "Vyatipata",
  "Variyan",
  "Parigha",
  "Shiva",
  "Siddha",
  "Sadhya",
  "Shubha",
  "Shukla",
  "Brahma",
  "Indra",
  "Vaidhriti"
];
var KARANS_HI = [
  "\u092C\u0935",
  "\u092C\u093E\u0932\u0935",
  "\u0915\u094C\u0932\u0935",
  "\u0924\u0948\u0924\u093F\u0932",
  "\u0917\u0930",
  "\u0935\u0923\u093F\u091C",
  "\u0935\u093F\u0937\u094D\u091F\u093F (\u092D\u0926\u094D\u0930\u093E)",
  "\u0936\u0915\u0941\u0928\u093F",
  "\u091A\u0924\u0941\u0937\u094D\u092A\u093E\u0926",
  "\u0928\u093E\u0917",
  "\u0915\u093F\u0902\u0938\u094D\u0924\u0941\u0918\u094D\u0928"
];
var KARANS_EN = [
  "Bava",
  "Balava",
  "Kaulava",
  "Taitila",
  "Gara",
  "Vanija",
  "Vishti (Bhadra)",
  "Shakuni",
  "Chatushpada",
  "Naga",
  "Kimstughna"
];
var WEEKDAYS_HI = [
  "\u0930\u0935\u093F\u0935\u093E\u0930",
  "\u0938\u094B\u092E\u0935\u093E\u0930",
  "\u092E\u0902\u0917\u0932\u0935\u093E\u0930",
  "\u092C\u0941\u0927\u0935\u093E\u0930",
  "\u0917\u0941\u0930\u0941\u0935\u093E\u0930",
  "\u0936\u0941\u0915\u094D\u0930\u0935\u093E\u0930",
  "\u0936\u0928\u093F\u0935\u093E\u0930"
];
var WEEKDAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
];
var MAAS_HI = [
  "\u091A\u0948\u0924\u094D\u0930",
  "\u0935\u0948\u0936\u093E\u0916",
  "\u091C\u094D\u092F\u0947\u0937\u094D\u0920",
  "\u0906\u0937\u093E\u0922\u093C",
  "\u0936\u094D\u0930\u093E\u0935\u0923",
  "\u092D\u093E\u0926\u094D\u0930\u092A\u0926",
  "\u0906\u0936\u094D\u0935\u093F\u0928",
  "\u0915\u093E\u0930\u094D\u0924\u093F\u0915",
  "\u092E\u093E\u0930\u094D\u0917\u0936\u0940\u0930\u094D\u0937",
  "\u092A\u094C\u0937",
  "\u092E\u093E\u0918",
  "\u092B\u093E\u0932\u094D\u0917\u0941\u0928"
];
var SAURA_MAAS_HI = [
  "\u092E\u0947\u0937",
  "\u0935\u0943\u0937\u092D",
  "\u092E\u093F\u0925\u0941\u0928",
  "\u0915\u0930\u094D\u0915",
  "\u0938\u093F\u0902\u0939",
  "\u0915\u0928\u094D\u092F\u093E",
  "\u0924\u0941\u0932\u093E",
  "\u0935\u0943\u0936\u094D\u091A\u093F\u0915",
  "\u0927\u0928\u0941",
  "\u092E\u0915\u0930",
  "\u0915\u0941\u0902\u092D",
  "\u092E\u0940\u0928"
];
var SAMVATSARS_HI = [
  "\u092A\u094D\u0930\u092D\u0935",
  "\u0935\u093F\u092D\u0935",
  "\u0936\u0941\u0915\u094D\u0932",
  "\u092A\u094D\u0930\u092E\u094B\u0926",
  "\u092A\u094D\u0930\u091C\u093E\u092A\u0924\u093F",
  "\u0905\u0902\u0917\u093F\u0930\u093E",
  "\u0936\u094D\u0930\u0940\u092E\u0941\u0916",
  "\u092D\u093E\u0935",
  "\u092F\u0941\u0935\u093E",
  "\u0927\u093E\u0924\u093E",
  "\u0908\u0936\u094D\u0935\u0930",
  "\u092C\u0939\u0941\u0927\u093E\u0928\u094D\u092F",
  "\u092A\u094D\u0930\u092E\u093E\u0925\u0940",
  "\u0935\u093F\u0915\u094D\u0930\u092E",
  "\u0935\u0943\u0937",
  "\u091A\u093F\u0924\u094D\u0930\u092D\u093E\u0928\u0941",
  "\u0938\u094D\u0935\u092D\u093E\u0928\u0941",
  "\u0924\u093E\u0930\u0923",
  "\u092A\u093E\u0930\u094D\u0925\u093F\u0935",
  "\u0935\u094D\u092F\u092F",
  "\u0938\u0930\u094D\u0935\u091C\u093F\u0924\u094D",
  "\u0938\u0930\u094D\u0935\u0927\u093E\u0930\u0940",
  "\u0935\u093F\u0930\u094B\u0927\u0940",
  "\u0935\u093F\u0915\u0943\u0924\u093F",
  "\u0916\u0930",
  "\u0928\u0902\u0926\u0928",
  "\u0935\u093F\u091C\u092F",
  "\u091C\u092F",
  "\u092E\u0928\u094D\u092E\u0925",
  "\u0926\u0941\u0930\u094D\u092E\u0941\u0916",
  "\u0939\u0947\u092E\u0932\u092E\u094D\u092C\u0940",
  "\u0935\u093F\u0932\u092E\u094D\u092C\u0940",
  "\u0935\u093F\u0915\u093E\u0930\u0940",
  "\u0936\u093E\u0930\u094D\u0935\u0930\u0940",
  "\u092A\u094D\u0932\u0935",
  "\u0936\u0941\u092D\u0915\u0943\u0924\u094D",
  "\u0936\u094B\u092D\u0915\u0943\u0924\u094D",
  "\u0915\u094D\u0930\u094B\u0927\u0940",
  "\u0935\u093F\u0936\u094D\u0935\u093E\u0935\u0938\u0941",
  "\u092A\u0930\u093E\u092D\u0935",
  "\u092A\u094D\u0932\u0935\u0902\u0917",
  "\u0915\u0940\u0932\u0915",
  "\u0938\u094C\u092E\u094D\u092F",
  "\u0938\u093E\u0927\u093E\u0930\u0923",
  "\u0935\u093F\u0930\u094B\u0927\u0915\u0943\u0924\u094D",
  "\u092A\u0930\u093F\u0927\u093E\u0935\u0940",
  "\u092A\u094D\u0930\u092E\u093E\u0926\u0940",
  "\u0906\u0928\u0928\u094D\u0926",
  "\u0930\u093E\u0915\u094D\u0937\u0938",
  "\u0928\u0932",
  "\u092A\u093F\u0902\u0917\u0932",
  "\u0915\u093E\u0932\u092F\u0941\u0915\u094D\u0924",
  "\u0938\u093F\u0926\u094D\u0927\u093E\u0930\u094D\u0925\u0940",
  "\u0930\u094C\u0926\u094D\u0930",
  "\u0926\u0941\u0930\u094D\u092E\u0924\u093F",
  "\u0926\u0941\u0928\u094D\u0926\u0941\u092D\u093F",
  "\u0930\u0941\u0927\u093F\u0930\u094B\u0926\u094D\u0917\u093E\u0930\u0940",
  "\u0930\u0915\u094D\u0924\u093E\u0915\u094D\u0937",
  "\u0915\u094D\u0930\u094B\u0927\u0928",
  "\u0905\u0915\u094D\u0937\u092F"
];
var DISHA_SHOOL_HI = [
  "\u092A\u0936\u094D\u091A\u093F\u092E",
  "\u092A\u0942\u0930\u094D\u0935",
  "\u0909\u0924\u094D\u0924\u0930",
  "\u0909\u0924\u094D\u0924\u0930",
  "\u0926\u0915\u094D\u0937\u093F\u0923",
  "\u092A\u0936\u094D\u091A\u093F\u092E",
  "\u092A\u0942\u0930\u094D\u0935"
];
var DISHA_SHOOL_PARIHAR_HI = [
  "\u0926\u0932\u093F\u092F\u093E / \u0918\u0940 \u0916\u093E\u0915\u0930",
  "\u0926\u0930\u094D\u092A\u0923 \u0926\u0947\u0916\u0915\u0930",
  "\u0917\u0941\u0921\u093C \u0916\u093E\u0915\u0930",
  "\u0927\u0928\u093F\u092F\u093E \u0916\u093E\u0915\u0930",
  "\u0926\u0939\u0940 \u0916\u093E\u0915\u0930",
  "\u091C\u094C \u0916\u093E\u0915\u0930",
  "\u0905\u0926\u0930\u0915 / \u0909\u0921\u093C\u0926 \u0916\u093E\u0915\u0930"
];
var DAY_MUHURTAS = [
  { nameHi: "\u0930\u0941\u0926\u094D\u0930", ok: false },
  { nameHi: "\u0906\u0939\u093F", ok: false },
  { nameHi: "\u092E\u093F\u0924\u094D\u0930", ok: true },
  { nameHi: "\u092A\u093F\u0924\u0943", ok: false },
  { nameHi: "\u0935\u0938\u0941", ok: true },
  { nameHi: "\u0935\u093E\u0930\u093E\u0939", ok: true },
  { nameHi: "\u0935\u093F\u0936\u094D\u0935\u0947\u0926\u0947\u0935", ok: true },
  { nameHi: "\u0905\u092D\u093F\u091C\u093F\u0924\u094D", ok: true },
  { nameHi: "\u0935\u093F\u0927\u093E\u0924\u093E", ok: true },
  { nameHi: "\u092A\u0941\u0930\u0941\u0939\u0942\u0924", ok: true },
  { nameHi: "\u0935\u093E\u0939\u093F\u0928\u0940", ok: false },
  { nameHi: "\u0928\u0915\u094D\u0924\u0928\u0915\u0930\u093E", ok: false },
  { nameHi: "\u0935\u0930\u0941\u0923", ok: true },
  { nameHi: "\u0905\u0930\u094D\u092F\u092E\u093E", ok: true },
  { nameHi: "\u092D\u0917", ok: false }
];
var NIGHT_MUHURTAS = [
  { nameHi: "\u0917\u093F\u0930\u0940\u0936", ok: false },
  { nameHi: "\u0905\u091C\u092A\u093E\u0926", ok: false },
  { nameHi: "\u0905\u0939\u093F\u0930\u094D\u092C\u0941\u0927\u094D\u0928\u094D\u092F", ok: true },
  { nameHi: "\u092A\u0942\u0937\u093E", ok: true },
  { nameHi: "\u0905\u0936\u094D\u0935\u093F\u0928\u0940", ok: true },
  { nameHi: "\u092F\u092E", ok: false },
  { nameHi: "\u0905\u0917\u094D\u0928\u093F", ok: false },
  { nameHi: "\u0935\u093F\u0927\u093E\u0924\u093E", ok: true },
  { nameHi: "\u091A\u0923\u094D\u0921", ok: false },
  { nameHi: "\u0905\u0926\u093F\u0924\u093F", ok: true },
  { nameHi: "\u091C\u0940\u0935 / \u0905\u092E\u0943\u0924", ok: true },
  { nameHi: "\u0935\u093F\u0937\u094D\u0923\u0941", ok: true },
  { nameHi: "\u0926\u094D\u092F\u0941\u092E\u0926\u094D\u0917\u0926\u094D\u092F\u0941\u0924\u093F", ok: true },
  { nameHi: "\u092C\u094D\u0930\u0939\u094D\u092E", ok: true },
  { nameHi: "\u0938\u092E\u0941\u0926\u094D\u0930", ok: true }
];
var DUSHT_DAY_INDICES = {
  0: [14],
  // Sun
  1: [9, 12],
  // Mon
  2: [4],
  // Tue (also 7th night muhurta)
  3: [8],
  // Wed
  4: [6, 12],
  // Thu
  5: [4, 9],
  // Fri
  6: [1, 2]
  // Sat
};
var DUSHT_NIGHT_INDICES = {
  2: [7]
  // Tuesday night 7th muhurta
};
var KANTAKA_DAY_IDX = { 0: 10, 1: 8, 2: 6, 3: 4, 4: 10, 5: 12, 6: 2 };
var YAMAGHANTA_DAY_IDX = { 0: 12, 1: 10, 2: 8, 3: 6, 4: 4, 5: 2, 6: 14 };
var KULIKA_DAY_IDX = { 0: 14, 1: 12, 2: 10, 3: 8, 4: 6, 5: 4, 6: 2 };
var KALAVELA_DAY_IDX = { 0: 2, 1: 14, 2: 12, 3: 10, 4: 8, 5: 6, 6: 4 };
var HORA_SEQUENCE = [
  { lordHi: "\u0936\u0928\u093F", lordEn: "Saturn", quality: "bad", purposeHi: "\u0924\u0947\u0932, \u0932\u094B\u0939\u093E, \u092E\u0936\u0940\u0928\u0930\u0940, \u0928\u094C\u0915\u0930\u0940, \u0928\u094D\u092F\u093E\u092F \u0915\u093E\u0930\u094D\u092F" },
  { lordHi: "\u0917\u0941\u0930\u0941", lordEn: "Jupiter", quality: "good", purposeHi: "\u0936\u093F\u0915\u094D\u0937\u093E, \u0935\u093F\u0935\u093E\u0939, \u0927\u0930\u094D\u092E, \u0928\u093F\u0935\u0947\u0936, \u0906\u0927\u094D\u092F\u093E\u0924\u094D\u092E\u093F\u0915 \u0915\u093E\u0930\u094D\u092F" },
  { lordHi: "\u092E\u0902\u0917\u0932", lordEn: "Mars", quality: "bad", purposeHi: "\u0938\u093E\u0939\u0938, \u092D\u0942\u092E\u093F, \u0928\u093F\u0930\u094D\u092E\u093E\u0923, \u0936\u0932\u094D\u092F \u0915\u094D\u0930\u093F\u092F\u093E, \u0916\u0947\u0932" },
  { lordHi: "\u0938\u0942\u0930\u094D\u092F", lordEn: "Sun", quality: "bad", purposeHi: "\u0938\u0930\u0915\u093E\u0930\u0940 \u0915\u093E\u0930\u094D\u092F, \u0930\u093E\u091C\u0928\u0940\u0924\u093F, \u0928\u0947\u0924\u0943\u0924\u094D\u0935, \u092A\u094D\u0930\u0936\u093E\u0938\u0928" },
  { lordHi: "\u0936\u0941\u0915\u094D\u0930", lordEn: "Venus", quality: "good", purposeHi: "\u0935\u093F\u0935\u093E\u0939, \u0915\u0932\u093E, \u0938\u094C\u0902\u0926\u0930\u094D\u092F, \u0935\u093E\u0939\u0928, \u0935\u0938\u094D\u0924\u094D\u0930, \u0906\u092D\u0942\u0937\u0923" },
  { lordHi: "\u092C\u0941\u0927", lordEn: "Mercury", quality: "good", purposeHi: "\u0935\u094D\u092F\u093E\u092A\u093E\u0930, \u0932\u0947\u0916\u0928, \u0938\u0902\u0935\u093E\u0926, \u092C\u0948\u0902\u0915\u093F\u0902\u0917, \u0935\u093F\u0926\u094D\u092F\u093E\u0930\u0902\u092D" },
  { lordHi: "\u091A\u0928\u094D\u0926\u094D\u0930\u092E\u093E", lordEn: "Moon", quality: "good", purposeHi: "\u092F\u093E\u0924\u094D\u0930\u093E, \u091C\u0932 \u0915\u093E\u0930\u094D\u092F, \u0915\u0932\u093E, \u092E\u0928 \u0915\u0940 \u0936\u093E\u0902\u0924\u093F, \u0914\u0937\u0927\u093F" }
];
var WEEKDAY_HORA_START_IDX = [3, 6, 2, 5, 1, 4, 0];
var CHOGHADIYA_META = {
  udveg: { nameHi: "\u0909\u0926\u094D\u0935\u0947\u0917", nameEn: "Udveg", quality: "bad", meaningHi: "\u0905\u0936\u0941\u092D (\u0938\u0930\u0915\u093E\u0930\u0940 \u0915\u093E\u0930\u094D\u092F \u0939\u0947\u0924\u0941 \u0905\u0928\u0941\u0915\u0942\u0932)" },
  chal: { nameHi: "\u091A\u0930", nameEn: "Chara", quality: "neutral", meaningHi: "\u0936\u0941\u092D (\u092F\u093E\u0924\u094D\u0930\u093E \u090F\u0935\u0902 \u0917\u0924\u093F\u0936\u0940\u0932 \u0915\u093E\u0930\u094D\u092F \u0939\u0947\u0924\u0941 \u0909\u0924\u094D\u0924\u092E)" },
  labh: { nameHi: "\u0932\u093E\u092D", nameEn: "Labha", quality: "good", meaningHi: "\u0936\u0941\u092D (\u0935\u094D\u092F\u093E\u092A\u093E\u0930, \u0936\u093F\u0915\u094D\u0937\u093E \u090F\u0935\u0902 \u0927\u0928 \u0932\u093E\u092D \u0939\u0947\u0924\u0941 \u0909\u0924\u094D\u0924\u092E)" },
  amrit: { nameHi: "\u0905\u092E\u0943\u0924", nameEn: "Amrit", quality: "good", meaningHi: "\u0938\u0930\u094D\u0935\u094B\u0924\u094D\u0924\u092E \u0936\u0941\u092D (\u0938\u092D\u0940 \u092E\u093E\u0902\u0917\u0932\u093F\u0915 \u0915\u093E\u0930\u094D\u092F\u094B\u0902 \u0939\u0947\u0924\u0941 \u0936\u094D\u0930\u0947\u0937\u094D\u0920)" },
  kaal: { nameHi: "\u0915\u093E\u0932", nameEn: "Kaala", quality: "bad", meaningHi: "\u0905\u0936\u0941\u092D (\u0927\u0928 \u0938\u0902\u0917\u094D\u0930\u0939 \u0935 \u0917\u094B\u092A\u0928\u0940\u092F \u0915\u093E\u0930\u094D\u092F\u094B\u0902 \u0915\u094B \u091B\u094B\u0921\u093C\u0915\u0930 \u0935\u0930\u094D\u091C\u093F\u0924)" },
  shubh: { nameHi: "\u0936\u0941\u092D", nameEn: "Shubha", quality: "good", meaningHi: "\u0936\u0941\u092D (\u0935\u093F\u0935\u093E\u0939, \u092A\u0942\u091C\u093E \u090F\u0935\u0902 \u0927\u093E\u0930\u094D\u092E\u093F\u0915 \u0915\u093E\u0930\u094D\u092F\u094B\u0902 \u0939\u0947\u0924\u0941 \u0936\u094D\u0930\u0947\u0937\u094D\u0920)" },
  rog: { nameHi: "\u0930\u094B\u0917", nameEn: "Roga", quality: "bad", meaningHi: "\u0905\u0936\u0941\u092D (\u0928\u090F \u0915\u093E\u0930\u094D\u092F \u0935\u0930\u094D\u091C\u093F\u0924, \u0935\u093F\u0935\u093E\u0926 \u0935 \u091A\u093F\u0915\u093F\u0924\u094D\u0938\u093E \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924)" }
};
var DAY_CHOGHADIYA_ORDER = [
  ["udveg", "chal", "labh", "amrit", "kaal", "shubh", "rog", "udveg"],
  // Sun
  ["amrit", "kaal", "shubh", "rog", "udveg", "chal", "labh", "amrit"],
  // Mon
  ["rog", "udveg", "chal", "labh", "amrit", "kaal", "shubh", "rog"],
  // Tue
  ["labh", "amrit", "kaal", "shubh", "rog", "udveg", "chal", "labh"],
  // Wed
  ["shubh", "rog", "udveg", "chal", "labh", "amrit", "kaal", "shubh"],
  // Thu
  ["chal", "labh", "amrit", "kaal", "shubh", "rog", "udveg", "chal"],
  // Fri
  ["kaal", "shubh", "rog", "udveg", "chal", "labh", "amrit", "kaal"]
  // Sat
];
var NIGHT_CHOGHADIYA_ORDER = [
  ["shubh", "amrit", "chal", "rog", "kaal", "labh", "udveg", "shubh"],
  // Sun
  ["chal", "rog", "kaal", "labh", "udveg", "shubh", "amrit", "chal"],
  // Mon
  ["kaal", "labh", "udveg", "shubh", "amrit", "chal", "rog", "kaal"],
  // Tue
  ["udveg", "shubh", "amrit", "chal", "rog", "kaal", "labh", "udveg"],
  // Wed
  ["amrit", "chal", "rog", "kaal", "labh", "udveg", "shubh", "amrit"],
  // Thu
  ["rog", "kaal", "labh", "udveg", "shubh", "amrit", "chal", "rog"],
  // Fri
  ["labh", "udveg", "shubh", "amrit", "chal", "rog", "kaal", "labh"]
  // Sat
];
var RAHU_OCTANT = [7, 1, 6, 4, 5, 3, 2];
var YAMAGANDA_OCTANT = [4, 3, 2, 1, 0, 6, 5];
var GULIKA_OCTANT = [6, 5, 4, 3, 2, 1, 0];
var PANCHAK_BY_WEEKDAY = {
  0: { typeHi: "\u0930\u094B\u0917 \u092A\u0902\u091A\u0915", typeEn: "Roga Panchak", severity: "bad", descriptionHi: "\u0930\u0935\u093F\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u0930\u094B\u0917 \u092A\u0902\u091A\u0915 \u0936\u093E\u0930\u0940\u0930\u093F\u0915 \u0915\u0937\u094D\u091F, \u092E\u093E\u0928\u0938\u093F\u0915 \u0924\u0928\u093E\u0935 \u0914\u0930 \u0936\u0941\u092D \u0915\u093E\u0930\u094D\u092F\u094B\u0902 \u092E\u0947\u0902 \u092C\u093E\u0927\u093E \u0915\u093E\u0930\u0915 \u092E\u093E\u0928\u093E \u091C\u093E\u0924\u093E \u0939\u0948\u0964" },
  1: { typeHi: "\u0930\u093E\u091C \u092A\u0902\u091A\u0915", typeEn: "Raja Panchak", severity: "good", descriptionHi: "\u0938\u094B\u092E\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u0930\u093E\u091C \u092A\u0902\u091A\u0915 \u0938\u0930\u0915\u093E\u0930\u0940 \u0915\u093E\u0930\u094D\u092F, \u0938\u0902\u092A\u0924\u094D\u0924\u093F \u0935 \u0930\u093E\u091C\u0928\u0940\u0924\u093F\u0915 \u092E\u093E\u092E\u0932\u094B\u0902 \u092E\u0947\u0902 \u0936\u0941\u092D \u092B\u0932\u0926\u093E\u092F\u0940 \u092E\u093E\u0928\u093E \u091C\u093E\u0924\u093E \u0939\u0948\u0964" },
  2: { typeHi: "\u0905\u0917\u094D\u0928\u093F \u092A\u0902\u091A\u0915", typeEn: "Agni Panchak", severity: "bad", descriptionHi: "\u092E\u0902\u0917\u0932\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u0905\u0917\u094D\u0928\u093F \u092A\u0902\u091A\u0915 \u092E\u0947\u0902 \u0905\u0917\u094D\u0928\u093F \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0915\u093E\u0930\u094D\u092F, \u0914\u091C\u093E\u0930 \u0916\u0930\u0940\u0926 \u0935 \u092D\u0935\u0928 \u0928\u093F\u0930\u094D\u092E\u093E\u0923 \u0915\u0940 \u0936\u0941\u0930\u0941\u0906\u0924 \u0935\u0930\u094D\u091C\u093F\u0924 \u0939\u0948\u0964" },
  3: { typeHi: "\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u092A\u0902\u091A\u0915", typeEn: "General Panchak", severity: "mixed", descriptionHi: "\u092C\u0941\u0927\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u092A\u0902\u091A\u0915 \u0926\u094B\u0937\u0930\u0939\u093F\u0924/\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u0939\u094B\u0924\u093E \u0939\u0948; \u092A\u093E\u0930\u0902\u092A\u0930\u093F\u0915 \u092A\u0902\u091A\u0915 \u0928\u093F\u092F\u092E \u0932\u093E\u0917\u0942 \u0930\u0939\u0924\u0947 \u0939\u0948\u0902\u0964" },
  4: { typeHi: "\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u092A\u0902\u091A\u0915", typeEn: "General Panchak", severity: "mixed", descriptionHi: "\u0917\u0941\u0930\u0941\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u092A\u0902\u091A\u0915 \u0926\u094B\u0937\u0930\u0939\u093F\u0924/\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u0939\u094B\u0924\u093E \u0939\u0948; \u092A\u093E\u0930\u0902\u092A\u0930\u093F\u0915 \u092A\u0902\u091A\u0915 \u0928\u093F\u092F\u092E \u0932\u093E\u0917\u0942 \u0930\u0939\u0924\u0947 \u0939\u0948\u0902\u0964" },
  5: { typeHi: "\u091A\u094B\u0930 \u092A\u0902\u091A\u0915", typeEn: "Chora Panchak", severity: "bad", descriptionHi: "\u0936\u0941\u0915\u094D\u0930\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u091A\u094B\u0930 \u092A\u0902\u091A\u0915 \u092E\u0947\u0902 \u0927\u0928 \u0939\u093E\u0928\u093F \u0935 \u091A\u094B\u0930\u0940 \u0915\u0940 \u0906\u0936\u0902\u0915\u093E \u0930\u0939\u0924\u0940 \u0939\u0948; \u092F\u093E\u0924\u094D\u0930\u093E \u0935 \u0932\u0947\u0928-\u0926\u0947\u0928 \u092E\u0947\u0902 \u0938\u093E\u0935\u0927\u093E\u0928\u0940 \u0930\u0916\u0947\u0902\u0964" },
  6: { typeHi: "\u092E\u0943\u0924\u094D\u092F\u0941 \u092A\u0902\u091A\u0915", typeEn: "Mrityu Panchak", severity: "bad", descriptionHi: "\u0936\u0928\u093F\u0935\u093E\u0930 \u0938\u0947 \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u092E\u0943\u0924\u094D\u092F\u0941 \u092A\u0902\u091A\u0915 \u0938\u092C\u0938\u0947 \u0915\u0937\u094D\u091F\u0915\u093E\u0930\u0940 \u092E\u093E\u0928\u093E \u091C\u093E\u0924\u093E \u0939\u0948; \u091C\u094B\u0916\u093F\u092E \u092D\u0930\u0947 \u0915\u093E\u0930\u094D\u092F \u090F\u0935\u0902 \u092F\u093E\u0924\u094D\u0930\u093E \u092A\u0942\u0930\u094D\u0923\u0924\u0903 \u0935\u0930\u094D\u091C\u093F\u0924 \u0939\u0948\u0902\u0964" }
};
function getBhadraVaas(moonRashiIndex) {
  if ([0, 1, 2, 7].includes(moonRashiIndex)) {
    return {
      vaasHi: "\u0938\u094D\u0935\u0930\u094D\u0917",
      vaasEn: "Swarga",
      isAuspicious: true,
      noteHi: "\u0938\u094D\u0935\u0930\u094D\u0917 \u0935\u093E\u0938\u093F\u0928\u0940 \u092D\u0926\u094D\u0930\u093E \u092A\u0943\u0925\u094D\u0935\u0940 \u092A\u0930 \u0936\u0941\u092D \u092B\u0932\u0926\u093E\u092F\u0940 \u092E\u093E\u0928\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964"
    };
  }
  if ([5, 6, 8, 9].includes(moonRashiIndex)) {
    return {
      vaasHi: "\u092A\u093E\u0924\u093E\u0932",
      vaasEn: "Patala",
      isAuspicious: true,
      noteHi: "\u092A\u093E\u0924\u093E\u0932 \u0935\u093E\u0938\u093F\u0928\u0940 \u092D\u0926\u094D\u0930\u093E \u092A\u0943\u0925\u094D\u0935\u0940 \u092A\u0930 \u0936\u0941\u092D \u0935 \u0927\u0928 \u0932\u093E\u092D\u092A\u094D\u0930\u0926 \u092E\u093E\u0928\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964"
    };
  }
  return {
    vaasHi: "\u092E\u0943\u0924\u094D\u092F\u0941",
    vaasEn: "Mrityu",
    isAuspicious: false,
    noteHi: "\u092E\u0943\u0924\u094D\u092F\u0941 \u0932\u094B\u0915 (\u092A\u0943\u0925\u094D\u0935\u0940) \u0915\u0940 \u092D\u0926\u094D\u0930\u093E \u0905\u0936\u0941\u092D \u0939\u0948; \u0907\u0938 \u0905\u0935\u0927\u093F \u092E\u0947\u0902 \u0938\u092D\u0940 \u0936\u0941\u092D \u0935 \u092E\u093E\u0902\u0917\u0932\u093F\u0915 \u0915\u093E\u0930\u094D\u092F \u0935\u0930\u094D\u091C\u093F\u0924 \u0939\u0948\u0902\u0964"
  };
}

// src/engine/panchangEngine.ts
var PLANET_SHORTS = {
  Sun: "\u0938\u0942",
  Moon: "\u091A\u0902",
  Mars: "\u092E\u0902",
  Mercury: "\u092C\u0941",
  Jupiter: "\u0917\u0941",
  Venus: "\u0936\u0941",
  Saturn: "\u0936",
  Rahu: "\u0930\u093E",
  Ketu: "\u0915\u0947"
};
var sunSidAtMs = (ms) => getSunSiderealLon(Astronomy2.MakeTime(new Date(ms)));
var moonSidAtMs = (ms) => getMoonSiderealLon(Astronomy2.MakeTime(new Date(ms)));
var tithiAngleAtMs = (ms) => norm360(moonSidAtMs(ms) - sunSidAtMs(ms));
var yogaAngleAtMs = (ms) => norm360(moonSidAtMs(ms) + sunSidAtMs(ms));
function computeSamvatAndMaas(sunriseDate, sunSidereal) {
  const srTime = Astronomy2.MakeTime(sunriseDate);
  const searchBackStart = Astronomy2.MakeTime(new Date(sunriseDate.getTime() - 32 * 864e5));
  let prevNewMoon = Astronomy2.SearchMoonPhase(0, searchBackStart, 35);
  if (!prevNewMoon || prevNewMoon.date.getTime() > sunriseDate.getTime()) {
    const earlier = Astronomy2.MakeTime(new Date(sunriseDate.getTime() - 62 * 864e5));
    prevNewMoon = Astronomy2.SearchMoonPhase(0, earlier, 35);
  }
  while (prevNewMoon) {
    const nextCheck = Astronomy2.SearchMoonPhase(0, Astronomy2.MakeTime(new Date(prevNewMoon.date.getTime() + 2 * 864e5)), 35);
    if (nextCheck && nextCheck.date.getTime() <= sunriseDate.getTime()) {
      prevNewMoon = nextCheck;
    } else {
      break;
    }
  }
  const nextNewMoon = prevNewMoon ? Astronomy2.SearchMoonPhase(0, Astronomy2.MakeTime(new Date(prevNewMoon.date.getTime() + 2 * 864e5)), 35) : null;
  const sunAtPrevNM = prevNewMoon ? getSunSiderealLon(prevNewMoon) : sunSidereal;
  const sunAtNextNM = nextNewMoon ? getSunSiderealLon(nextNewMoon) : sunSidereal;
  const rashiAtPrevNM = Math.floor(sunAtPrevNM / 30) % 12;
  const rashiAtNextNM = Math.floor(sunAtNextNM / 30) % 12;
  const isAdhikMaas = prevNewMoon && nextNewMoon ? rashiAtPrevNM === rashiAtNextNM : false;
  const amantIdx = (rashiAtPrevNM + 1) % 12;
  const amantMaasBase = MAAS_HI[amantIdx];
  const amantMaas = isAdhikMaas ? `\u0905\u0927\u093F\u0915 ${amantMaasBase}` : amantMaasBase;
  const elong = norm360(getMoonSiderealLon(srTime) - sunSidereal);
  const isKrishna = elong >= 180;
  const purnimantIdx = isKrishna ? (amantIdx + 1) % 12 : amantIdx;
  const purnimantMaasBase = MAAS_HI[purnimantIdx];
  const purnimantMaas = isAdhikMaas ? `\u0905\u0927\u093F\u0915 ${purnimantMaasBase}` : purnimantMaasBase;
  const sunRashiIdx = Math.floor(sunSidereal / 30) % 12;
  const sauraMaas = SAURA_MAAS_HI[sunRashiIdx];
  const ayan = sunRashiIdx >= 9 || sunRashiIdx <= 2 ? "\u0909\u0924\u094D\u0924\u0930\u093E\u092F\u0923" : "\u0926\u0915\u094D\u0937\u093F\u0923\u093E\u092F\u0928";
  const rituMap = {
    0: "\u0935\u0938\u0902\u0924",
    1: "\u0935\u0938\u0902\u0924",
    // Chaitra, Vaishakha
    2: "\u0917\u094D\u0930\u0940\u0937\u094D\u092E",
    3: "\u0917\u094D\u0930\u0940\u0937\u094D\u092E",
    // Jyeshtha, Ashadha
    4: "\u0935\u0930\u094D\u0937\u093E",
    5: "\u0935\u0930\u094D\u0937\u093E",
    // Shravana, Bhadrapada
    6: "\u0936\u0930\u0926",
    7: "\u0936\u0930\u0926",
    // Ashwin, Kartika
    8: "\u0939\u0947\u092E\u0902\u0924",
    9: "\u0939\u0947\u092E\u0902\u0924",
    // Margashirsha, Pausha
    10: "\u0936\u093F\u0936\u093F\u0930",
    11: "\u0936\u093F\u0936\u093F\u0930"
    // Magha, Phalguna
  };
  const ritu = rituMap[amantIdx] || "\u0936\u093F\u0936\u093F\u0930";
  const gYear = sunriseDate.getUTCFullYear();
  const gMonth = sunriseDate.getUTCMonth() + 1;
  const isBeforeHinduNewYear = gMonth <= 3 || gMonth === 4 && amantIdx >= 10;
  const shaka = gYear - 78 - (isBeforeHinduNewYear ? 1 : 0);
  const vikram = gYear + 57 - (isBeforeHinduNewYear ? 1 : 0);
  const kali = gYear + 3101 - (isBeforeHinduNewYear ? 1 : 0);
  const shakaSamvatsarIdx = ((shaka + 11) % 60 + 60) % 60;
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
function detectFestivals(params) {
  const { tithis, nakshatras, weekday, amantIndex, purnimantIndex, isAdhikMaas, sunRashiAtSunrise, sunRashiAtNextSunrise } = params;
  const fests = [];
  const tNums = new Set(tithis.map((t) => t.tithiNum1To30));
  const seen = /* @__PURE__ */ new Set();
  const add = (nameHi, type, descriptionHi) => {
    if (!seen.has(nameHi)) {
      seen.add(nameHi);
      fests.push({ nameHi, type, descriptionHi });
    }
  };
  if (tNums.has(11)) add("\u0936\u0941\u0915\u094D\u0932 \u092A\u0915\u094D\u0937 \u090F\u0915\u093E\u0926\u0936\u0940 \u0935\u094D\u0930\u0924", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0936\u094D\u0930\u0940\u0939\u0930\u093F \u0935\u093F\u0937\u094D\u0923\u0941 \u0915\u094B \u0938\u092E\u0930\u094D\u092A\u093F\u0924 \u090F\u0915\u093E\u0926\u0936\u0940 \u0935\u094D\u0930\u0924\u0964");
  if (tNums.has(26)) add("\u0915\u0943\u0937\u094D\u0923 \u092A\u0915\u094D\u0937 \u090F\u0915\u093E\u0926\u0936\u0940 \u0935\u094D\u0930\u0924", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0936\u094D\u0930\u0940\u0939\u0930\u093F \u0935\u093F\u0937\u094D\u0923\u0941 \u0915\u094B \u0938\u092E\u0930\u094D\u092A\u093F\u0924 \u090F\u0915\u093E\u0926\u0936\u0940 \u0935\u094D\u0930\u0924\u0964");
  if (tNums.has(13) || tNums.has(28)) {
    const prefix = weekday === 1 ? "\u0938\u094B\u092E " : weekday === 2 ? "\u092D\u094C\u092E " : weekday === 6 ? "\u0936\u0928\u093F " : "";
    add(`${prefix}\u092A\u094D\u0930\u0926\u094B\u0937 \u0935\u094D\u0930\u0924`, "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0936\u093F\u0935 \u0915\u0940 \u0906\u0930\u093E\u0927\u0928\u093E \u0939\u0947\u0924\u0941 \u092A\u094D\u0930\u0926\u094B\u0937 \u0915\u093E\u0932 \u092E\u0947\u0902 \u0905\u0924\u094D\u092F\u0902\u0924 \u092A\u0941\u0923\u094D\u092F\u0926\u093E\u092F\u0940 \u0935\u094D\u0930\u0924\u0964");
  }
  if (tNums.has(19)) add("\u0938\u0902\u0915\u0937\u094D\u091F\u0940 \u091A\u0924\u0941\u0930\u094D\u0925\u0940", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0936\u094D\u0930\u0940\u0917\u0923\u0947\u0936 \u0915\u094B \u0938\u092E\u0930\u094D\u092A\u093F\u0924 \u0915\u0943\u0937\u094D\u0923 \u092A\u0915\u094D\u0937 \u091A\u0924\u0941\u0930\u094D\u0925\u0940 \u0935\u094D\u0930\u0924\u0964");
  if (tNums.has(4)) add("\u0935\u093F\u0928\u093E\u092F\u0915 \u091A\u0924\u0941\u0930\u094D\u0925\u0940", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0936\u094D\u0930\u0940\u0917\u0923\u0947\u0936 \u0915\u0940 \u092A\u0942\u091C\u093E \u0939\u0947\u0924\u0941 \u0936\u0941\u0915\u094D\u0932 \u092A\u0915\u094D\u0937 \u091A\u0924\u0941\u0930\u094D\u0925\u0940\u0964");
  if (tNums.has(29)) add("\u092E\u093E\u0938\u093F\u0915 \u0936\u093F\u0935\u0930\u093E\u0924\u094D\u0930\u093F", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0936\u093F\u0935 \u0915\u094B \u0938\u092E\u0930\u094D\u092A\u093F\u0924 \u0915\u0943\u0937\u094D\u0923 \u091A\u0924\u0941\u0930\u094D\u0926\u0936\u0940 \u0935\u094D\u0930\u0924\u0964");
  if (tNums.has(30)) {
    const prefix = weekday === 1 ? "\u0938\u094B\u092E\u0935\u0924\u0940 " : weekday === 6 ? "\u0936\u0928\u093F " : "";
    add(`${prefix}\u0905\u092E\u093E\u0935\u0938\u094D\u092F\u093E`, "vrata", "\u092A\u093F\u0924\u0943 \u0924\u0930\u094D\u092A\u0923, \u0938\u094D\u0928\u093E\u0928 \u090F\u0935\u0902 \u0926\u093E\u0928 \u0939\u0947\u0924\u0941 \u092A\u0941\u0923\u094D\u092F \u0924\u093F\u0925\u093F\u0964");
  }
  if (tNums.has(15)) add("\u092A\u0942\u0930\u094D\u0923\u093F\u092E\u093E \u0935\u094D\u0930\u0924", "vrata", "\u0938\u0924\u094D\u092F\u0928\u093E\u0930\u093E\u092F\u0923 \u092A\u0942\u091C\u093E, \u0938\u094D\u0928\u093E\u0928 \u0914\u0930 \u0926\u093E\u0928 \u0939\u0947\u0924\u0941 \u0936\u0941\u092D \u092A\u0942\u0930\u094D\u0923\u093F\u092E\u093E \u0924\u093F\u0925\u093F\u0964");
  if (tNums.has(8)) add("\u092E\u093E\u0938\u093F\u0915 \u0926\u0941\u0930\u094D\u0917\u093E\u0937\u094D\u091F\u092E\u0940", "vrata", "\u092E\u093E\u0901 \u0926\u0941\u0930\u094D\u0917\u093E \u0915\u0940 \u0906\u0930\u093E\u0927\u0928\u093E \u0939\u0947\u0924\u0941 \u0936\u0941\u0915\u094D\u0932 \u0905\u0937\u094D\u091F\u092E\u0940\u0964");
  if (tNums.has(23)) add("\u0915\u093E\u0932\u093E\u0937\u094D\u091F\u092E\u0940", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0915\u093E\u0932 \u092D\u0948\u0930\u0935 \u0915\u094B \u0938\u092E\u0930\u094D\u092A\u093F\u0924 \u0915\u0943\u0937\u094D\u0923 \u0905\u0937\u094D\u091F\u092E\u0940\u0964");
  if (tNums.has(6)) add("\u0938\u094D\u0915\u0928\u094D\u0926 \u0937\u0937\u094D\u0920\u0940", "vrata", "\u092D\u0917\u0935\u093E\u0928 \u0915\u093E\u0930\u094D\u0924\u093F\u0915\u0947\u092F \u0915\u0940 \u0906\u0930\u093E\u0927\u0928\u093E\u0964");
  if (nakshatras.some((n) => n.index === 7)) {
    if (weekday === 0) add("\u0930\u0935\u093F \u092A\u0941\u0937\u094D\u092F \u092F\u094B\u0917", "auspicious", "\u0938\u094D\u0935\u0930\u094D\u0923, \u0935\u093E\u0939\u0928 \u0935 \u0928\u090F \u0915\u093E\u0930\u094D\u092F \u092A\u094D\u0930\u093E\u0930\u0902\u092D \u0939\u0947\u0924\u0941 \u0905\u0924\u094D\u092F\u0902\u0924 \u0936\u0941\u092D \u092F\u094B\u0917\u0964");
    else if (weekday === 4) add("\u0917\u0941\u0930\u0941 \u092A\u0941\u0937\u094D\u092F \u092F\u094B\u0917", "auspicious", "\u0938\u092E\u0943\u0926\u094D\u0927\u093F, \u0935\u094D\u092F\u093E\u092A\u093E\u0930 \u0935 \u0928\u093F\u0935\u0947\u0936 \u0939\u0947\u0924\u0941 \u0938\u0930\u094D\u0935\u094B\u0924\u094D\u0924\u092E \u0936\u0941\u092D \u092F\u094B\u0917\u0964");
  }
  if (nakshatras.some((n) => n.index === 3)) add("\u0930\u094B\u0939\u093F\u0923\u0940 \u0935\u094D\u0930\u0924", "vrata", "\u091C\u0948\u0928 \u092A\u0930\u0902\u092A\u0930\u093E \u092E\u0947\u0902 \u0935\u093F\u0936\u0947\u0937 \u0930\u0942\u092A \u0938\u0947 \u092A\u0942\u091C\u094D\u092F \u0930\u094B\u0939\u093F\u0923\u0940 \u0928\u0915\u094D\u0937\u0924\u094D\u0930 \u0935\u094D\u0930\u0924\u0964");
  if (sunRashiAtSunrise !== sunRashiAtNextSunrise) {
    const sName = RASHI_NAMES_HI[sunRashiAtNextSunrise];
    const special = sunRashiAtNextSunrise === 9 ? " (\u092E\u0915\u0930 \u0938\u0902\u0915\u094D\u0930\u093E\u0902\u0924\u093F / \u0909\u0924\u094D\u0924\u0930\u093E\u092F\u0923)" : sunRashiAtNextSunrise === 0 ? " (\u092E\u0947\u0937 \u0938\u0902\u0915\u094D\u0930\u093E\u0902\u0924\u093F / \u0935\u0948\u0936\u093E\u0916\u0940)" : "";
    add(`${sName} \u0938\u0902\u0915\u094D\u0930\u093E\u0902\u0924\u093F${special}`, "sankranti", `\u0938\u0942\u0930\u094D\u092F \u0915\u093E ${sName} \u0930\u093E\u0936\u093F \u092E\u0947\u0902 \u092A\u094D\u0930\u0935\u0947\u0936; \u0926\u093E\u0928-\u092A\u0941\u0923\u094D\u092F \u0915\u093E \u0935\u093F\u0936\u0947\u0937 \u092E\u0939\u0924\u094D\u0935\u0964`);
  }
  if (!isAdhikMaas) {
    if (amantIndex === 0 && tNums.has(1)) add("\u091A\u0948\u0924\u094D\u0930 \u0928\u0935\u0930\u093E\u0924\u094D\u0930\u093F \u092A\u094D\u0930\u093E\u0930\u0902\u092D / \u0917\u0941\u0921\u093C\u0940 \u092A\u0921\u093C\u0935\u093E", "festival", "\u0939\u093F\u0928\u094D\u0926\u0942 \u0928\u0935\u0935\u0930\u094D\u0937 \u090F\u0935\u0902 \u0935\u093E\u0938\u0902\u0924\u093F\u0915 \u0928\u0935\u0930\u093E\u0924\u094D\u0930\u093F \u092A\u094D\u0930\u093E\u0930\u0902\u092D\u0964");
    if (amantIndex === 0 && tNums.has(9)) add("\u0930\u093E\u092E \u0928\u0935\u092E\u0940", "festival", "\u092E\u0930\u094D\u092F\u093E\u0926\u093E \u092A\u0941\u0930\u0941\u0937\u094B\u0924\u094D\u0924\u092E \u0936\u094D\u0930\u0940\u0930\u093E\u092E \u092A\u094D\u0930\u093E\u0915\u091F\u094D\u092F\u094B\u0924\u094D\u0938\u0935\u0964");
    if (amantIndex === 0 && tNums.has(15)) add("\u0939\u0928\u0941\u092E\u093E\u0928 \u091C\u0928\u094D\u092E\u094B\u0924\u094D\u0938\u0935", "festival", "\u0938\u0902\u0915\u091F\u092E\u094B\u091A\u0928 \u0936\u094D\u0930\u0940\u0939\u0928\u0941\u092E\u093E\u0928 \u091C\u0940 \u0915\u093E \u092A\u094D\u0930\u093E\u0915\u091F\u094D\u092F\u094B\u0924\u094D\u0938\u0935\u0964");
    if (amantIndex === 1 && tNums.has(3)) add("\u0905\u0915\u094D\u0937\u092F \u0924\u0943\u0924\u0940\u092F\u093E", "festival", "\u0905\u0915\u094D\u0937\u092F \u092A\u0941\u0923\u094D\u092F \u090F\u0935\u0902 \u0905\u092C\u0942\u091D \u092E\u0941\u0939\u0942\u0930\u094D\u0924\u0964");
    if (amantIndex === 4 && tNums.has(15)) add("\u0930\u0915\u094D\u0937\u093E \u092C\u0902\u0927\u0928", "festival", "\u092D\u093E\u0908-\u092C\u0939\u0928 \u0915\u0947 \u092A\u093E\u0935\u0928 \u0938\u094D\u0928\u0947\u0939 \u0915\u093E \u092E\u0939\u093E\u092A\u0930\u094D\u0935\u0964");
    if (purnimantIndex === 5 && tNums.has(23)) add("\u0936\u094D\u0930\u0940\u0915\u0943\u0937\u094D\u0923 \u091C\u0928\u094D\u092E\u093E\u0937\u094D\u091F\u092E\u0940", "festival", "\u092D\u0917\u0935\u093E\u0928 \u0936\u094D\u0930\u0940\u0915\u0943\u0937\u094D\u0923 \u0915\u093E \u091C\u0928\u094D\u092E\u094B\u0924\u094D\u0938\u0935\u0964");
    if (amantIndex === 5 && tNums.has(4)) add("\u0917\u0923\u0947\u0936 \u091A\u0924\u0941\u0930\u094D\u0925\u0940", "festival", "\u092D\u0917\u0935\u093E\u0928 \u0936\u094D\u0930\u0940\u0917\u0923\u0947\u0936 \u092A\u094D\u0930\u093E\u0915\u091F\u094D\u092F\u094B\u0924\u094D\u0938\u0935\u0964");
    if (amantIndex === 6 && tNums.has(1)) add("\u0936\u093E\u0930\u0926\u0940\u092F \u0928\u0935\u0930\u093E\u0924\u094D\u0930\u093F \u092A\u094D\u0930\u093E\u0930\u0902\u092D", "festival", "\u092E\u093E\u0901 \u091C\u0917\u0926\u092E\u094D\u092C\u093E \u0915\u0940 \u0928\u094C \u0926\u093F\u0935\u0938\u0940\u092F \u0909\u092A\u093E\u0938\u0928\u093E \u0915\u093E \u092A\u094D\u0930\u093E\u0930\u0902\u092D\u0964");
    if (amantIndex === 6 && tNums.has(10)) add("\u0935\u093F\u091C\u092F\u093E\u0926\u0936\u092E\u0940 (\u0926\u0936\u0939\u0930\u093E)", "festival", "\u0905\u0927\u0930\u094D\u092E \u092A\u0930 \u0927\u0930\u094D\u092E \u0915\u0940 \u0935\u093F\u091C\u092F \u0915\u093E \u092E\u0939\u093E\u092A\u0930\u094D\u0935\u0964");
    if (purnimantIndex === 7 && tNums.has(28)) add("\u0927\u0928\u0924\u0947\u0930\u0938 (\u0927\u0928\u0924\u094D\u0930\u092F\u094B\u0926\u0936\u0940)", "festival", "\u092D\u0917\u0935\u093E\u0928 \u0927\u0928\u094D\u0935\u0902\u0924\u0930\u093F \u090F\u0935\u0902 \u0915\u0941\u092C\u0947\u0930 \u092A\u0942\u091C\u093E\u0964");
    if (purnimantIndex === 7 && tNums.has(30)) add("\u0926\u0940\u092A\u093E\u0935\u0932\u0940", "festival", "\u092E\u0939\u093E\u0932\u0915\u094D\u0937\u094D\u092E\u0940 \u092A\u0942\u091C\u0928 \u090F\u0935\u0902 \u0926\u0940\u092A\u094B\u0902 \u0915\u093E \u092E\u0939\u093E\u092A\u0930\u094D\u0935\u0964");
    if (purnimantIndex === 11 && tNums.has(29)) add("\u092E\u0939\u093E\u0936\u093F\u0935\u0930\u093E\u0924\u094D\u0930\u093F", "festival", "\u092D\u0917\u0935\u093E\u0928 \u0936\u093F\u0935 \u090F\u0935\u0902 \u092E\u093E\u0901 \u092A\u093E\u0930\u094D\u0935\u0924\u0940 \u0915\u0947 \u0935\u093F\u0935\u093E\u0939 \u0915\u093E \u092E\u0939\u093E\u092A\u0930\u094D\u0935\u0964");
    if (amantIndex === 11 && tNums.has(15)) add("\u0939\u094B\u0932\u093F\u0915\u093E \u0926\u0939\u0928", "festival", "\u092D\u0915\u094D\u0924 \u092A\u094D\u0930\u0939\u094D\u0932\u093E\u0926 \u0915\u0940 \u092D\u0915\u094D\u0924\u093F \u0914\u0930 \u092C\u0941\u0930\u093E\u0908 \u092A\u0930 \u0905\u091A\u094D\u091B\u093E\u0908 \u0915\u0940 \u0935\u093F\u091C\u092F\u0964");
  }
  return fests;
}
function calculatePanchang(coords) {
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
  const observer = new Astronomy2.Observer(coords.lat, coords.lon, 0);
  const nextDateStr = addDaysToDateStr(coords.date, 1);
  const afterNextDateStr = addDaysToDateStr(coords.date, 2);
  const localMidnightUtc = getLocalMidnightUtc(coords.date, coords.tz);
  const nextLocalMidnightUtc = getLocalMidnightUtc(nextDateStr, coords.tz);
  const afterNextLocalMidnightUtc = getLocalMidnightUtc(afterNextDateStr, coords.tz);
  const rawSunrise = findLocalRiseSet(Astronomy2.Body.Sun, observer, 1, localMidnightUtc, nextLocalMidnightUtc);
  const rawSunset = findLocalRiseSet(Astronomy2.Body.Sun, observer, -1, localMidnightUtc, nextLocalMidnightUtc);
  const rawNextSunrise = findLocalRiseSet(Astronomy2.Body.Sun, observer, 1, nextLocalMidnightUtc, afterNextLocalMidnightUtc);
  const isPolarEdge = !rawSunrise || !rawSunset || !rawNextSunrise;
  const sunriseDate = rawSunrise ?? new Date(localMidnightUtc.getTime() + 6 * 36e5);
  const sunsetDate = rawSunset ?? new Date(localMidnightUtc.getTime() + 18 * 36e5);
  const nextSunriseDate = rawNextSunrise ?? new Date(nextLocalMidnightUtc.getTime() + 6 * 36e5);
  const moonriseDate = findLocalRiseSet(Astronomy2.Body.Moon, observer, 1, localMidnightUtc, nextLocalMidnightUtc);
  const moonsetDate = findLocalRiseSet(Astronomy2.Body.Moon, observer, -1, localMidnightUtc, nextLocalMidnightUtc);
  const srMs = sunriseDate.getTime();
  const ssMs = sunsetDate.getTime();
  const nextSrMs = nextSunriseDate.getTime();
  const dayDurationMs = Math.max(1, ssMs - srMs);
  const nightDurationMs = Math.max(1, nextSrMs - ssMs);
  const srTime = Astronomy2.MakeTime(sunriseDate);
  const nextSrTime = Astronomy2.MakeTime(nextSunriseDate);
  const dayOfWeek = getLocalWeekday(sunriseDate, coords.tz);
  const weekdayHi = WEEKDAYS_HI[dayOfWeek];
  const weekdayEn = WEEKDAYS_EN[dayOfWeek];
  const ayanamshaDeg = getLahiriAyanamsha(srTime, true);
  const ayanamshaMeanDeg = getLahiriAyanamsha(srTime, false);
  const jdUT = getJulianDateUT(srTime);
  const tzOffsetMin = Math.round(getTzOffsetMs(sunriseDate, coords.tz) / 6e4);
  const tzSign = tzOffsetMin >= 0 ? "+" : "-";
  const utcOffsetStr = `${tzSign}${String(Math.floor(Math.abs(tzOffsetMin) / 60)).padStart(2, "0")}:${String(Math.abs(tzOffsetMin) % 60).padStart(2, "0")}`;
  const sunSidereal = getSunSiderealLon(srTime);
  const sunSiderealNextSr = getSunSiderealLon(nextSrTime);
  const moonSidereal = getMoonSiderealLon(srTime);
  const sunRashiIdx = Math.floor(sunSidereal / 30) % 12;
  const sunRashiNextSrIdx = Math.floor(sunSiderealNextSr / 30) % 12;
  const moonRashiIdx = Math.floor(moonSidereal / 30) % 12;
  const moonIllum = Astronomy2.Illumination(Astronomy2.Body.Moon, srTime);
  const phaseFraction = moonIllum.phase_fraction;
  const illuminationPct = `${(phaseFraction * 100).toFixed(1)}%`;
  const moonElong = norm360(moonSidereal - sunSidereal);
  const isWaxing = moonElong < 180;
  const pakshaHi = isWaxing ? "\u0936\u0941\u0915\u094D\u0932" : "\u0915\u0943\u0937\u094D\u0923";
  const pakshaEn = isWaxing ? "Shukla" : "Krishna";
  const moonRashiSegs = findAngleSegments(moonSidAtMs, 30, srMs, nextSrMs, 15 * 60 * 1e3, 1);
  const moonRashiTransitions = moonRashiSegs.map((seg) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(moonSidAtMs, 30, srMs, 60 * 36e5, 30 * 6e4) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(moonSidAtMs, 30, nextSrMs, 60 * 36e5, 30 * 6e4) : seg.endDate;
    return {
      rashiIndex: seg.index,
      rashiHi: RASHI_NAMES_HI[seg.index],
      rashiEn: RASHI_NAMES_EN[seg.index],
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });
  const moonRashiChangedToday = moonRashiSegs.length > 1;
  const moonRashiTill = moonRashiChangedToday ? formatDualTime(moonRashiSegs[0].endDate, sunriseDate, coords.tz, coords.date) : moonRashiTransitions[0].end;
  const moonRashiNext = moonRashiChangedToday ? RASHI_NAMES_HI[moonRashiSegs[1].index] : RASHI_NAMES_HI[(moonRashiIdx + 1) % 12];
  const samvat = computeSamvatAndMaas(sunriseDate, sunSidereal);
  const tithiSegs = findAngleSegments(tithiAngleAtMs, 12, srMs, nextSrMs, 15 * 60 * 1e3, 1);
  const tithis = tithiSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(tithiAngleAtMs, 12, srMs, 32 * 36e5, 20 * 6e4) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(tithiAngleAtMs, 12, nextSrMs, 32 * 36e5, 20 * 6e4) : seg.endDate;
    const idx = seg.index;
    const tPakshaHi = idx < 15 ? "\u0936\u0941\u0915\u094D\u0932" : "\u0915\u0943\u0937\u094D\u0923";
    const tPakshaEn = idx < 15 ? "Shukla" : "Krishna";
    return {
      index: idx,
      tithiNum1To30: idx + 1,
      nameHi: TITHIS_HI[idx],
      fullNameHi: `${tPakshaHi} \u092A\u0915\u094D\u0937 ${TITHIS_HI[idx]}`,
      nameEn: `${tPakshaEn} ${TITHIS_EN[idx]}`,
      pakshaHi: tPakshaHi,
      pakshaEn: tPakshaEn,
      isActiveAtSunrise: i === 0,
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });
  const NAK_STEP = 360 / 27;
  const nakSegs = findAngleSegments(moonSidAtMs, NAK_STEP, srMs, nextSrMs, 15 * 60 * 1e3, 1);
  const nakshatras = nakSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(moonSidAtMs, NAK_STEP, srMs, 32 * 36e5, 20 * 6e4) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(moonSidAtMs, NAK_STEP, nextSrMs, 32 * 36e5, 20 * 6e4) : seg.endDate;
    const idx = seg.index;
    const refMs = i === 0 ? srMs : Math.min(actualStart.getTime() + 1e3, actualEnd.getTime());
    const mLon = moonSidAtMs(refMs);
    const frac = mLon / NAK_STEP - Math.floor(mLon / NAK_STEP);
    const pada = Math.floor(frac * 4) + 1;
    const padaStep = NAK_STEP / 4;
    const pStartIdx = idx * 4;
    const padaTransitions = [1, 2, 3, 4].map((p) => {
      const pTargetStart = norm360((pStartIdx + p - 1) * padaStep);
      const pTargetEnd = norm360((pStartIdx + p) * padaStep);
      const pLo = actualStart.getTime() - 6e4;
      const pHi = actualEnd.getTime() + 6e4;
      const pS = p === 1 ? actualStart : bisectAngleCrossing(moonSidAtMs, pTargetStart, pLo, pHi, 1e3);
      const pE = p === 4 ? actualEnd : bisectAngleCrossing(moonSidAtMs, pTargetEnd, pLo, pHi, 1e3);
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
  const yogaSegs = findAngleSegments(yogaAngleAtMs, NAK_STEP, srMs, nextSrMs, 15 * 60 * 1e3, 1);
  const yogas = yogaSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(yogaAngleAtMs, NAK_STEP, srMs, 32 * 36e5, 20 * 6e4) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(yogaAngleAtMs, NAK_STEP, nextSrMs, 32 * 36e5, 20 * 6e4) : seg.endDate;
    return {
      index: seg.index,
      nameHi: YOGAS_HI[seg.index],
      nameEn: YOGAS_EN[seg.index],
      isActiveAtSunrise: i === 0,
      start: formatDualTime(actualStart, sunriseDate, coords.tz, coords.date),
      end: formatDualTime(actualEnd, sunriseDate, coords.tz, coords.date)
    };
  });
  const karanSegs = findAngleSegments(tithiAngleAtMs, 6, srMs, nextSrMs, 10 * 60 * 1e3, 1);
  const karans = karanSegs.map((seg, i) => {
    const actualStart = seg.clippedStart ? findSegmentStartBefore(tithiAngleAtMs, 6, srMs, 18 * 36e5, 10 * 6e4) : seg.startDate;
    const actualEnd = seg.clippedEnd ? findSegmentEndAfter(tithiAngleAtMs, 6, nextSrMs, 18 * 36e5, 10 * 6e4) : seg.endDate;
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
  const octantMs = dayDurationMs / 8;
  const makeOctant = (nameHi, oct, isAuspicious, descriptionHi) => ({
    nameHi,
    start: formatDualTime(new Date(srMs + oct * octantMs), sunriseDate, coords.tz, coords.date),
    end: formatDualTime(new Date(srMs + (oct + 1) * octantMs), sunriseDate, coords.tz, coords.date),
    isAuspicious,
    ...descriptionHi ? { descriptionHi } : {}
  });
  const rahuKaal = makeOctant("\u0930\u093E\u0939\u0941 \u0915\u093E\u0932", RAHU_OCTANT[dayOfWeek], false, "\u0907\u0938 \u0905\u0935\u0927\u093F \u092E\u0947\u0902 \u0936\u0941\u092D \u0935 \u0928\u0935\u0940\u0928 \u0915\u093E\u0930\u094D\u092F \u0906\u0930\u0902\u092D \u0928\u0939\u0940\u0902 \u0915\u093F\u090F \u091C\u093E\u0924\u0947\u0964");
  const yamaganda = makeOctant("\u092F\u092E\u0917\u0923\u094D\u0921", YAMAGANDA_OCTANT[dayOfWeek], false, "\u092E\u0939\u0924\u094D\u0935\u092A\u0942\u0930\u094D\u0923 \u090F\u0935\u0902 \u092E\u093E\u0902\u0917\u0932\u093F\u0915 \u0915\u093E\u0930\u094D\u092F\u094B\u0902 \u0938\u0947 \u092C\u091A\u0947\u0902\u0964");
  const gulika = makeOctant("\u0917\u0941\u0932\u093F\u0915 \u0915\u093E\u0932", GULIKA_OCTANT[dayOfWeek], true, "\u092A\u093E\u0930\u0902\u092A\u0930\u093F\u0915 \u0930\u0942\u092A \u0938\u0947 \u0907\u0938 \u0915\u093E\u0932 \u092E\u0947\u0902 \u0915\u093F\u090F \u0917\u090F \u0915\u093E\u0930\u094D\u092F \u092A\u0941\u0928\u0930\u093E\u0935\u0943\u0924\u094D\u0924\u093F \u0935\u093E\u0932\u0947 \u0939\u094B\u0924\u0947 \u0939\u0948\u0902\u0964");
  const dayMuhMs = dayDurationMs / 15;
  const nightMuhMs = nightDurationMs / 15;
  const makeDayMuh = (idx1) => ({
    start: formatDualTime(new Date(srMs + (idx1 - 1) * dayMuhMs), sunriseDate, coords.tz, coords.date),
    end: formatDualTime(new Date(srMs + idx1 * dayMuhMs), sunriseDate, coords.tz, coords.date)
  });
  const makeNightMuh = (idx1) => ({
    start: formatDualTime(new Date(ssMs + (idx1 - 1) * nightMuhMs), sunriseDate, coords.tz, coords.date),
    end: formatDualTime(new Date(ssMs + idx1 * nightMuhMs), sunriseDate, coords.tz, coords.date)
  });
  const abhijitRange = makeDayMuh(8);
  const wednesdayCaution = dayOfWeek === 3;
  const abhijit = {
    nameHi: "\u0905\u092D\u093F\u091C\u0940\u0924 \u092E\u0941\u0939\u0942\u0930\u094D\u0924",
    ...abhijitRange,
    isAuspicious: !wednesdayCaution,
    wednesdayCaution,
    noteHi: wednesdayCaution ? "\u092C\u0941\u0927\u0935\u093E\u0930 \u0915\u094B \u0905\u092D\u093F\u091C\u0940\u0924 \u092E\u0941\u0939\u0942\u0930\u094D\u0924 \u092E\u0947\u0902 \u0936\u0941\u092D \u0915\u093E\u0930\u094D\u092F\u094B\u0902 \u0938\u0947 \u092C\u091A\u0928\u0947 \u0915\u0940 \u092A\u0930\u0902\u092A\u0930\u093E \u0939\u0948\u0964" : "\u0938\u0930\u094D\u0935\u094B\u0924\u094D\u0924\u092E \u0936\u0941\u092D \u092E\u0941\u0939\u0942\u0930\u094D\u0924 (15 \u0926\u093F\u0928 \u0915\u0947 \u092E\u0941\u0939\u0942\u0930\u094D\u0924\u094B\u0902 \u092E\u0947\u0902 8\u0935\u093E\u0902 \u092E\u0941\u0939\u0942\u0930\u094D\u0924)\u0964"
  };
  const dushtMuhurta = [
    ...(DUSHT_DAY_INDICES[dayOfWeek] || []).map((i) => ({ period: "day", index: i, ...makeDayMuh(i) })),
    ...(DUSHT_NIGHT_INDICES[dayOfWeek] || []).map((i) => ({ period: "night", index: i, ...makeNightMuh(i) }))
  ];
  const kantaka = { nameHi: "\u0915\u0902\u091F\u0915", ...makeDayMuh(KANTAKA_DAY_IDX[dayOfWeek]) };
  const yamaghanta = { nameHi: "\u092F\u092E\u0918\u0923\u094D\u091F", ...makeDayMuh(YAMAGHANTA_DAY_IDX[dayOfWeek]) };
  const kulika = { nameHi: "\u0915\u0941\u0932\u093F\u0915", ...makeDayMuh(KULIKA_DAY_IDX[dayOfWeek]) };
  const kalavela = { nameHi: "\u0915\u093E\u0932\u0935\u0947\u0932\u093E / \u0905\u0930\u094D\u0926\u094D\u0927\u092F\u093E\u092E", ...makeDayMuh(KALAVELA_DAY_IDX[dayOfWeek]) };
  const doGhati = [
    ...DAY_MUHURTAS.map((m, idx) => ({
      number: idx + 1,
      period: "day",
      nameHi: m.nameHi,
      ok: m.ok && !(dayOfWeek === 3 && idx === 7),
      ...makeDayMuh(idx + 1)
    })),
    ...NIGHT_MUHURTAS.map((m, idx) => ({
      number: idx + 16,
      period: "night",
      nameHi: m.nameHi,
      ok: m.ok,
      ...makeNightMuh(idx + 1)
    }))
  ];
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
      period: isDay ? "day" : "night",
      lordHi: hMeta.lordHi,
      lordEn: hMeta.lordEn,
      quality: hMeta.quality,
      purposeHi: hMeta.purposeHi,
      start: formatDualTime(new Date(hStart), sunriseDate, coords.tz, coords.date),
      end: formatDualTime(new Date(hEnd), sunriseDate, coords.tz, coords.date)
    };
  });
  const midStartMs = localMidnightUtc.getTime();
  const midEndMs = nextLocalMidnightUtc.getTime();
  const midHourMs = (midEndMs - midStartMs) / 24;
  const prevDateStr = addDaysToDateStr(coords.date, -1);
  const prevLocalMidUtc = getLocalMidnightUtc(prevDateStr, coords.tz);
  const prevSunrise = findLocalRiseSet(Astronomy2.Body.Sun, observer, 1, prevLocalMidUtc, localMidnightUtc) ?? new Date(prevLocalMidUtc.getTime() + 6 * 36e5);
  const prevSunset = findLocalRiseSet(Astronomy2.Body.Sun, observer, -1, prevLocalMidUtc, localMidnightUtc) ?? new Date(prevLocalMidUtc.getTime() + 18 * 36e5);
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
      period: hMid >= srMs && hMid < ssMs ? "day" : "night",
      lordHi: hMeta.lordHi,
      lordEn: hMeta.lordEn,
      quality: hMeta.quality,
      purposeHi: hMeta.purposeHi,
      start: formatDualTime(new Date(hStart), sunriseDate, coords.tz, coords.date),
      end: formatDualTime(new Date(hEnd), sunriseDate, coords.tz, coords.date)
    };
  });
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
  const lagnaAtMs = (ms) => getSiderealLagnaLon(Astronomy2.MakeTime(new Date(ms)), coords.lat, coords.lon);
  const lagnaSegs = findAngleSegments(lagnaAtMs, 30, srMs, nextSrMs, 5 * 60 * 1e3, 1);
  const lagnaTransitions = lagnaSegs.map((seg) => {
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
  const planetBodies = [
    { body: Astronomy2.Body.Sun, nameHi: "\u0938\u0942\u0930\u094D\u092F", nameEn: "Sun" },
    { body: Astronomy2.Body.Moon, nameHi: "\u091A\u0928\u094D\u0926\u094D\u0930\u092E\u093E", nameEn: "Moon" },
    { body: Astronomy2.Body.Mars, nameHi: "\u092E\u0902\u0917\u0932", nameEn: "Mars" },
    { body: Astronomy2.Body.Mercury, nameHi: "\u092C\u0941\u0927", nameEn: "Mercury" },
    { body: Astronomy2.Body.Jupiter, nameHi: "\u0917\u0941\u0930\u0941", nameEn: "Jupiter" },
    { body: Astronomy2.Body.Venus, nameHi: "\u0936\u0941\u0915\u094D\u0930", nameEn: "Venus" },
    { body: Astronomy2.Body.Saturn, nameHi: "\u0936\u0928\u093F", nameEn: "Saturn" }
  ];
  const planets = planetBodies.map((p) => {
    const sid = getBodySiderealLon(p.body, srTime);
    const speed = getBodySiderealSpeed(p.body, srTime);
    const rIdx = Math.floor(sid / 30) % 12;
    const degInRashi = sid % 30;
    const nIdx = Math.floor(sid / NAK_STEP) % 27;
    const nPada = Math.floor((sid / NAK_STEP - Math.floor(sid / NAK_STEP)) * 4) + 1;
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
  const rahuTrueSid = getRahuSiderealLon(srTime, true);
  const rahuMeanSid = norm360(getMeanRahuTropicalLon(srTime) - ayanamshaDeg);
  const rahuSpeed = getRahuSiderealSpeed(srTime, true);
  const ketuTrueSid = norm360(rahuTrueSid + 180);
  const ketuMeanSid = norm360(rahuMeanSid + 180);
  for (const node of [
    { nameHi: "\u0930\u093E\u0939\u0941", nameEn: "Rahu", sid: rahuTrueSid, meanSid: rahuMeanSid },
    { nameHi: "\u0915\u0947\u0924\u0941", nameEn: "Ketu", sid: ketuTrueSid, meanSid: ketuMeanSid }
  ]) {
    const rIdx = Math.floor(node.sid / 30) % 12;
    const degInRashi = node.sid % 30;
    const nIdx = Math.floor(node.sid / NAK_STEP) % 27;
    const nPada = Math.floor((node.sid / NAK_STEP - Math.floor(node.sid / NAK_STEP)) * 4) + 1;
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
  const activeNakIdx = nakshatras[0].index;
  const tarabala = [];
  for (let b = 0; b < 27; b++) {
    const taraNum = (activeNakIdx - b + 27) % 9 + 1;
    if ([2, 4, 6, 8, 9].includes(taraNum)) {
      tarabala.push({
        index: b,
        nameHi: NAKSHATRAS_HI[b],
        nameEn: NAKSHATRAS_EN[b],
        taraNum
      });
    }
  }
  const chandrabala = [];
  for (const h of [1, 3, 6, 7, 10, 11]) {
    const j = (moonRashiIdx - (h - 1) + 12) % 12;
    chandrabala.push({
      rashiIndex: j,
      nameHi: RASHI_NAMES_HI[j],
      nameEn: RASHI_NAMES_EN[j],
      houseFromBirth: h
    });
  }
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
  const srDual = formatDualTime(sunriseDate, sunriseDate, coords.tz, coords.date);
  const ssDual = formatDualTime(sunsetDate, sunriseDate, coords.tz, coords.date);
  const mrDual = moonriseDate ? formatDualTime(moonriseDate, sunriseDate, coords.tz, coords.date) : null;
  const msDual = moonsetDate ? formatDualTime(moonsetDate, sunriseDate, coords.tz, coords.date) : null;
  const solarNoonDual = formatDualTime(new Date(srMs + dayDurationMs / 2), sunriseDate, coords.tz, coords.date);
  const nowDate = /* @__PURE__ */ new Date();
  const nowDual = formatDualTime(nowDate, sunriseDate, coords.tz, coords.date);
  const locDisplay = coords.locationName || `${coords.lat.toFixed(2)}\xB0N, ${coords.lon.toFixed(2)}\xB0E`;
  const dushtText = dushtMuhurta.map((d) => `${d.start.standard} \u0938\u0947 ${d.end.standard}`).join(", ");
  const tithiText = tithis.map((t) => `${t.fullNameHi} (${t.end.label} \u0924\u0915)`).join(" | ");
  const nakText = nakshatras.map((n) => `${n.nameHi} \u091A\u0930\u0923-${n.pada} (${n.end.label} \u0924\u0915)`).join(" | ");
  const yogaText = yogas.map((y) => `${y.nameHi} (${y.end.label} \u0924\u0915)`).join(" | ");
  const karanText = karans.map((k) => `${k.nameHi} (${k.end.label} \u0924\u0915)`).join(" | ");
  const festLine = festivals.length > 0 ? `
\u{1F389} \u0935\u094D\u0930\u0924/\u0924\u094D\u092F\u094B\u0939\u093E\u0930: ${festivals.map((f) => f.nameHi).join(", ")}
` : "";
  const shareText = `\u0965 \u0936\u094D\u0930\u0940 \u0938\u0928\u093E\u0924\u0928\u092E\u094D \u0926\u0948\u0928\u093F\u0915 \u092A\u0902\u091A\u093E\u0902\u0917 \u0965
\u{1F4C5} \u0926\u093F\u0928\u093E\u0902\u0915: ${coords.date} (${weekdayHi})
\u{1F4CD} \u0938\u094D\u0925\u093E\u0928: ${locDisplay}
\u{1F570}\uFE0F \u0935\u093F\u0915\u094D\u0930\u092E \u0938\u0902\u0935\u0924 ${samvat.vikram} (${samvat.vikramSamvatsar}) | \u0936\u0915 \u0938\u0902\u0935\u0924 ${samvat.shaka} | ${samvat.purnimantMaas} \u092E\u093E\u0938 (${pakshaHi} \u092A\u0915\u094D\u0937)
\u{1F9ED} \u0905\u092F\u0928: ${samvat.ayan} | \u090B\u0924\u0941: ${samvat.ritu}
${festLine}
\u2600\uFE0F \u0938\u0942\u0930\u094D\u092F\u094B\u0926\u092F: ${srDual.standard} | \u0938\u0942\u0930\u094D\u092F\u093E\u0938\u094D\u0924: ${ssDual.standard}
\u23F1\uFE0F \u0926\u093F\u0928\u092E\u093E\u0928: ${formatDuration(dayDurationMs).standard} (${formatDuration(dayDurationMs).vedic})
\u{1F319} \u091A\u0928\u094D\u0926\u094D\u0930\u094B\u0926\u092F: ${mrDual ? mrDual.standard : "\u0928\u0939\u0940\u0902"} | \u091A\u0928\u094D\u0926\u094D\u0930\u093E\u0938\u094D\u0924: ${msDual ? msDual.standard : "\u0928\u0939\u0940\u0902"}
\u{1F319} \u091A\u0928\u094D\u0926\u094D\u0930 \u0930\u093E\u0936\u093F: ${RASHI_NAMES_HI[moonRashiIdx]}${moonRashiChangedToday ? ` (${moonRashiTill.label} \u0924\u0915, \u092C\u093E\u0926 \u092E\u0947\u0902 ${moonRashiNext})` : ""}

\u{1F539} \u0924\u093F\u0925\u093F: ${tithiText}
\u{1F539} \u0928\u0915\u094D\u0937\u0924\u094D\u0930: ${nakText}
\u{1F539} \u092F\u094B\u0917: ${yogaText}
\u{1F539} \u0915\u0930\u0923: ${karanText}

\u2728 \u0936\u0941\u092D \u090F\u0935\u0902 \u0905\u0936\u0941\u092D \u092E\u0941\u0939\u0942\u0930\u094D\u0924:
\u2022 \u0905\u092D\u093F\u091C\u0940\u0924 \u092E\u0941\u0939\u0942\u0930\u094D\u0924: ${abhijit.start.standard} \u0938\u0947 ${abhijit.end.standard}${wednesdayCaution ? " (\u092C\u0941\u0927\u0935\u093E\u0930 \u0935\u0930\u094D\u091C\u094D\u092F)" : ""}
\u2022 \u0930\u093E\u0939\u0941 \u0915\u093E\u0932: ${rahuKaal.start.standard} \u0938\u0947 ${rahuKaal.end.standard}
\u2022 \u092F\u092E\u0917\u0923\u094D\u0921: ${yamaganda.start.standard} \u0938\u0947 ${yamaganda.end.standard}
\u2022 \u0917\u0941\u0932\u093F\u0915 \u0915\u093E\u0932: ${gulika.start.standard} \u0938\u0947 ${gulika.end.standard}
\u2022 \u0926\u0941\u0937\u094D\u091F\u092E\u0941\u0939\u0942\u0930\u094D\u0924: ${dushtText}
\u2022 \u0915\u0902\u091F\u0915: ${kantaka.start.standard} \u0938\u0947 ${kantaka.end.standard}
\u2022 \u092F\u092E\u0918\u0923\u094D\u091F: ${yamaghanta.start.standard} \u0938\u0947 ${yamaghanta.end.standard}
\u2022 \u0915\u0941\u0932\u093F\u0915: ${kulika.start.standard} \u0938\u0947 ${kulika.end.standard}
\u2022 \u0915\u093E\u0932\u0935\u0947\u0932\u093E/\u0905\u0930\u094D\u0926\u094D\u0927\u092F\u093E\u092E: ${kalavela.start.standard} \u0938\u0947 ${kalavela.end.standard}
\u2022 \u0926\u093F\u0936\u093E \u0936\u0942\u0932: ${DISHA_SHOOL_HI[dayOfWeek]} (\u092A\u0930\u093F\u0939\u093E\u0930: ${DISHA_SHOOL_PARIHAR_HI[dayOfWeek]})

\u{1F31F} \u0924\u093E\u0930\u093E\u092C\u0932: ${tarabala.map((t) => t.nameHi).join(", ")}
\u{1F319} \u091A\u0928\u094D\u0926\u094D\u0930\u092C\u0932: ${chandrabala.map((c) => c.nameHi).join(", ")}

\u{1F517} \u0938\u0902\u092A\u0942\u0930\u094D\u0923 \u0932\u093E\u0907\u0935 \u092A\u0902\u091A\u093E\u0902\u0917, \u091A\u094C\u0918\u0921\u093C\u093F\u092F\u093E, \u0939\u094B\u0930\u093E \u0935 \u0932\u0917\u094D\u0928 \u0915\u0941\u0902\u0921\u0932\u0940 \u0926\u0947\u0916\u0947\u0902:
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
        method: "Lahiri Chitrapaksha (IAE / SE_SIDM_LAHIRI)",
        decimal: Number(ayanamshaDeg.toFixed(6)),
        meanDecimal: Number(ayanamshaMeanDeg.toFixed(6)),
        formatted: formatDegMinSec(ayanamshaDeg)
      },
      calculationStandard: "Drik Ganita (VSOP87/ELP2000 via astronomy-engine, True Equinox of Date, Upper Limb + -0.8333\xB0 refraction, True Lunar Node)",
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
function getRefSunriseForEvent(eventDate, lat, lon, tz) {
  const localDateStr = getLocalDateStr(eventDate, tz);
  const obs = new Astronomy2.Observer(lat, lon, 0);
  const m0 = getLocalMidnightUtc(localDateStr, tz);
  const m1 = getLocalMidnightUtc(addDaysToDateStr(localDateStr, 1), tz);
  const sr = findLocalRiseSet(Astronomy2.Body.Sun, obs, 1, m0, m1) ?? new Date(m0.getTime() + 6 * 36e5);
  return { sunriseDate: sr, localDateStr };
}
function scanPanchak(yearMonth, coords) {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error(`Invalid month format (expected YYYY-MM): ${yearMonth}`);
  }
  const [y, m] = yearMonth.split("-").map(Number);
  const firstDayStr = `${yearMonth}-01`;
  const nextMonthY = m === 12 ? y + 1 : y;
  const nextMonthM = m === 12 ? 1 : m + 1;
  const nextFirstDayStr = `${nextMonthY}-${String(nextMonthM).padStart(2, "0")}-01`;
  const monthStartMs = getLocalMidnightUtc(firstDayStr, coords.tz).getTime();
  const monthEndMs = getLocalMidnightUtc(nextFirstDayStr, coords.tz).getTime();
  const scanStartMs = monthStartMs - 7 * 864e5;
  const scanEndMs = monthEndMs + 7 * 864e5;
  const stepMs = 3 * 36e5;
  const inPanchak = (ms) => moonSidAtMs(ms) >= 300;
  const intervals = [];
  let activeStart = inPanchak(scanStartMs) ? new Date(scanStartMs) : null;
  let prevState = inPanchak(scanStartMs);
  for (let t = scanStartMs + stepMs; t <= scanEndMs; t += stepMs) {
    const currState = inPanchak(t);
    if (!prevState && currState) {
      activeStart = bisectAngleCrossing(moonSidAtMs, 300, t - stepMs, t, 1e3);
    } else if (prevState && !currState && activeStart) {
      const endDate = bisectAngleCrossing(moonSidAtMs, 0, t - stepMs, t, 1e3);
      intervals.push({ startDate: activeStart, endDate });
      activeStart = null;
    }
    prevState = currState;
  }
  return intervals.filter((iv) => iv.endDate.getTime() > monthStartMs && iv.startDate.getTime() < monthEndMs).map((iv) => {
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
      durationHours: Number((durMs / 36e5).toFixed(2)),
      startsInPreviousMonth: iv.startDate.getTime() < monthStartMs,
      endsInNextMonth: iv.endDate.getTime() >= monthEndMs
    };
  });
}
function scanBhadra(yearMonth, coords) {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error(`Invalid month format (expected YYYY-MM): ${yearMonth}`);
  }
  const [y, m] = yearMonth.split("-").map(Number);
  const firstDayStr = `${yearMonth}-01`;
  const nextMonthY = m === 12 ? y + 1 : y;
  const nextMonthM = m === 12 ? 1 : m + 1;
  const nextFirstDayStr = `${nextMonthY}-${String(nextMonthM).padStart(2, "0")}-01`;
  const monthStartMs = getLocalMidnightUtc(firstDayStr, coords.tz).getTime();
  const monthEndMs = getLocalMidnightUtc(nextFirstDayStr, coords.tz).getTime();
  const scanStartMs = monthStartMs - 24 * 36e5;
  const scanEndMs = monthEndMs + 24 * 36e5;
  const segs = findAngleSegments(tithiAngleAtMs, 6, scanStartMs, scanEndMs, 60 * 60 * 1e3, 1);
  return segs.filter((seg) => {
    const { isBhadra } = getKaranFromNumber(seg.index + 1);
    return isBhadra && seg.endDate.getTime() > monthStartMs && seg.startDate.getTime() < monthEndMs;
  }).map((seg) => {
    const startRef = getRefSunriseForEvent(seg.startDate, coords.lat, coords.lon, coords.tz);
    const endRef = getRefSunriseForEvent(seg.endDate, coords.lat, coords.lon, coords.tz);
    const startWd = getLocalWeekday(seg.startDate, coords.tz);
    const endWd = getLocalWeekday(seg.endDate, coords.tz);
    const midMs = Math.round((seg.startDate.getTime() + seg.endDate.getTime()) / 2);
    const moonSidAtStart = moonSidAtMs(seg.startDate.getTime());
    const moonRashiIdx = Math.floor(moonSidAtStart / 30) % 12;
    const tithiIdx = Math.floor(tithiAngleAtMs(midMs) / 12) % 30;
    const pakshaHi = tithiIdx < 15 ? "\u0936\u0941\u0915\u094D\u0932" : "\u0915\u0943\u0937\u094D\u0923";
    const vaas = getBhadraVaas(moonRashiIdx);
    return {
      date: startRef.localDateStr,
      weekdayHi: WEEKDAYS_HI[startWd],
      weekdayEn: WEEKDAYS_EN[startWd],
      endDate: endRef.localDateStr,
      endWeekdayHi: WEEKDAYS_HI[endWd],
      karanNum: seg.index + 1,
      pakshaHi,
      tithiHi: `${pakshaHi} \u092A\u0915\u094D\u0937 ${TITHIS_HI[tithiIdx]}`,
      moonRashiHi: RASHI_NAMES_HI[moonRashiIdx],
      moonRashiEn: RASHI_NAMES_EN[moonRashiIdx],
      vaas: vaas.vaasHi,
      vaasEn: vaas.vaasEn,
      isAuspicious: vaas.isAuspicious,
      noteHi: vaas.noteHi,
      start: formatDualTime(seg.startDate, startRef.sunriseDate, coords.tz, startRef.localDateStr),
      end: formatDualTime(seg.endDate, endRef.sunriseDate, coords.tz, startRef.localDateStr),
      durationHours: Number(((seg.endDate.getTime() - seg.startDate.getTime()) / 36e5).toFixed(2))
    };
  });
}

// src/engine/locations.ts
import { find } from "geo-tz";

// src/data/locationsData.ts
var WORLD_LOCATIONS = [
  // Delhi NCR
  { id: "delhi", nameHi: "\u0928\u0908 \u0926\u093F\u0932\u094D\u0932\u0940", nameEn: "New Delhi", aliases: ["delhi", "\u0926\u093F\u0932\u094D\u0932\u0940", "dilli", "ncr"], stateHi: "\u0926\u093F\u0932\u094D\u0932\u0940", stateEn: "Delhi", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.6139, lon: 77.209, tz: "Asia/Kolkata" },
  { id: "noida", nameHi: "\u0928\u094B\u090F\u0921\u093E", nameEn: "Noida", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.5355, lon: 77.391, tz: "Asia/Kolkata" },
  { id: "ghaziabad", nameHi: "\u0917\u093E\u091C\u093F\u092F\u093E\u092C\u093E\u0926", nameEn: "Ghaziabad", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.6692, lon: 77.4538, tz: "Asia/Kolkata" },
  { id: "gurugram", nameHi: "\u0917\u0941\u0930\u0941\u0917\u094D\u0930\u093E\u092E", nameEn: "Gurugram", aliases: ["gurgaon", "\u0917\u0941\u0921\u093C\u0917\u093E\u0902\u0935"], stateHi: "\u0939\u0930\u093F\u092F\u093E\u0923\u093E", stateEn: "Haryana", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.4595, lon: 77.0266, tz: "Asia/Kolkata" },
  { id: "faridabad", nameHi: "\u092B\u0930\u0940\u0926\u093E\u092C\u093E\u0926", nameEn: "Faridabad", stateHi: "\u0939\u0930\u093F\u092F\u093E\u0923\u093E", stateEn: "Haryana", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.4089, lon: 77.3178, tz: "Asia/Kolkata" },
  // Madhya Pradesh (incl. Morena, Gwalior, Indore, Ujjain, Bhopal, etc.)
  { id: "morena", nameHi: "\u092E\u0941\u0930\u0948\u0928\u093E", nameEn: "Morena", aliases: ["muraina", "\u092E\u0941\u0930\u0947\u0928\u093E"], stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.5, lon: 78, tz: "Asia/Kolkata" },
  { id: "gwalior", nameHi: "\u0917\u094D\u0935\u093E\u0932\u093F\u092F\u0930", nameEn: "Gwalior", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.2183, lon: 78.1828, tz: "Asia/Kolkata" },
  { id: "bhind", nameHi: "\u092D\u093F\u0902\u0921", nameEn: "Bhind", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.5647, lon: 78.7876, tz: "Asia/Kolkata" },
  { id: "sheopur", nameHi: "\u0936\u094D\u092F\u094B\u092A\u0941\u0930", nameEn: "Sheopur", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.6672, lon: 76.696, tz: "Asia/Kolkata" },
  { id: "shivpuri", nameHi: "\u0936\u093F\u0935\u092A\u0941\u0930\u0940", nameEn: "Shivpuri", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.4232, lon: 77.6615, tz: "Asia/Kolkata" },
  { id: "datia", nameHi: "\u0926\u0924\u093F\u092F\u093E", nameEn: "Datia", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.6653, lon: 78.4609, tz: "Asia/Kolkata" },
  { id: "bhopal", nameHi: "\u092D\u094B\u092A\u093E\u0932", nameEn: "Bhopal", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.2599, lon: 77.4126, tz: "Asia/Kolkata" },
  { id: "indore", nameHi: "\u0907\u0902\u0926\u094C\u0930", nameEn: "Indore", aliases: ["\u0907\u0928\u094D\u0926\u094C\u0930"], stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.7196, lon: 75.8577, tz: "Asia/Kolkata" },
  { id: "ujjain", nameHi: "\u0909\u091C\u094D\u091C\u0948\u0928", nameEn: "Ujjain", aliases: ["avantika", "\u0905\u0935\u0902\u0924\u093F\u0915\u093E"], stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.1793, lon: 75.7849, tz: "Asia/Kolkata" },
  { id: "jabalpur", nameHi: "\u091C\u092C\u0932\u092A\u0941\u0930", nameEn: "Jabalpur", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.1815, lon: 79.9864, tz: "Asia/Kolkata" },
  { id: "rewa", nameHi: "\u0930\u0940\u0935\u093E", nameEn: "Rewa", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.5362, lon: 81.3037, tz: "Asia/Kolkata" },
  { id: "satna", nameHi: "\u0938\u0924\u0928\u093E", nameEn: "Satna", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.6005, lon: 80.8322, tz: "Asia/Kolkata" },
  { id: "sagar", nameHi: "\u0938\u093E\u0917\u0930", nameEn: "Sagar", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.8388, lon: 78.7378, tz: "Asia/Kolkata" },
  { id: "ratlam", nameHi: "\u0930\u0924\u0932\u093E\u092E", nameEn: "Ratlam", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.3315, lon: 75.0367, tz: "Asia/Kolkata" },
  { id: "dewas", nameHi: "\u0926\u0947\u0935\u093E\u0938", nameEn: "Dewas", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.9676, lon: 76.0534, tz: "Asia/Kolkata" },
  { id: "vidisha", nameHi: "\u0935\u093F\u0926\u093F\u0936\u093E", nameEn: "Vidisha", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.5251, lon: 77.8081, tz: "Asia/Kolkata" },
  { id: "chhatarpur", nameHi: "\u091B\u0924\u0930\u092A\u0941\u0930", nameEn: "Chhatarpur", aliases: ["bageshwar", "\u092C\u093E\u0917\u0947\u0936\u094D\u0935\u0930"], stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.9178, lon: 79.5919, tz: "Asia/Kolkata" },
  { id: "katni", nameHi: "\u0915\u091F\u0928\u0940", nameEn: "Katni", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.8343, lon: 80.3894, tz: "Asia/Kolkata" },
  { id: "khandwa", nameHi: "\u0916\u0902\u0921\u0935\u093E", nameEn: "Khandwa", aliases: ["omkareshwar", "\u0913\u0902\u0915\u093E\u0930\u0947\u0936\u094D\u0935\u0930"], stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 21.8245, lon: 76.352, tz: "Asia/Kolkata" },
  { id: "guna", nameHi: "\u0917\u0941\u0928\u093E", nameEn: "Guna", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.6465, lon: 77.3113, tz: "Asia/Kolkata" },
  { id: "chhindwara", nameHi: "\u091B\u093F\u0902\u0926\u0935\u093E\u0921\u093C\u093E", nameEn: "Chhindwara", stateHi: "\u092E\u0927\u094D\u092F \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Madhya Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.0574, lon: 78.9382, tz: "Asia/Kolkata" },
  // Uttar Pradesh (incl. Kashi, Ayodhya, Prayagraj, Mathura, Vrindavan)
  { id: "varanasi", nameHi: "\u0935\u093E\u0930\u093E\u0923\u0938\u0940 (\u0915\u093E\u0936\u0940)", nameEn: "Varanasi", aliases: ["kashi", "\u0915\u093E\u0936\u0940", "benares", "banaras", "\u092C\u0928\u093E\u0930\u0938"], stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.3176, lon: 82.9739, tz: "Asia/Kolkata" },
  { id: "ayodhya", nameHi: "\u0905\u092F\u094B\u0927\u094D\u092F\u093E", nameEn: "Ayodhya", aliases: ["faizabad", "\u0930\u093E\u092E\u091C\u0928\u094D\u092E\u092D\u0942\u092E\u093F"], stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.7922, lon: 82.1998, tz: "Asia/Kolkata" },
  { id: "prayagraj", nameHi: "\u092A\u094D\u0930\u092F\u093E\u0917\u0930\u093E\u091C", nameEn: "Prayagraj", aliases: ["allahabad", "\u0907\u0932\u093E\u0939\u093E\u092C\u093E\u0926", "sangam"], stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.4358, lon: 81.8463, tz: "Asia/Kolkata" },
  { id: "mathura", nameHi: "\u092E\u0925\u0941\u0930\u093E", nameEn: "Mathura", aliases: ["vrindavan", "\u0935\u0943\u0902\u0926\u093E\u0935\u0928", "\u0935\u0943\u0928\u094D\u0926\u093E\u0935\u0928"], stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 27.4924, lon: 77.6737, tz: "Asia/Kolkata" },
  { id: "lucknow", nameHi: "\u0932\u0916\u0928\u090A", nameEn: "Lucknow", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.8467, lon: 80.9462, tz: "Asia/Kolkata" },
  { id: "agra", nameHi: "\u0906\u0917\u0930\u093E", nameEn: "Agra", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 27.1767, lon: 78.0081, tz: "Asia/Kolkata" },
  { id: "kanpur", nameHi: "\u0915\u093E\u0928\u092A\u0941\u0930", nameEn: "Kanpur", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.4499, lon: 80.3319, tz: "Asia/Kolkata" },
  { id: "gorakhpur", nameHi: "\u0917\u094B\u0930\u0916\u092A\u0941\u0930", nameEn: "Gorakhpur", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.7606, lon: 83.3732, tz: "Asia/Kolkata" },
  { id: "jhansi", nameHi: "\u091D\u093E\u0902\u0938\u0940", nameEn: "Jhansi", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.4484, lon: 78.5685, tz: "Asia/Kolkata" },
  { id: "meerut", nameHi: "\u092E\u0947\u0930\u0920", nameEn: "Meerut", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.9845, lon: 77.7064, tz: "Asia/Kolkata" },
  { id: "aligarh", nameHi: "\u0905\u0932\u0940\u0917\u0922\u093C", nameEn: "Aligarh", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 27.8974, lon: 78.088, tz: "Asia/Kolkata" },
  { id: "bareilly", nameHi: "\u092C\u0930\u0947\u0932\u0940", nameEn: "Bareilly", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.367, lon: 79.4304, tz: "Asia/Kolkata" },
  { id: "moradabad", nameHi: "\u092E\u0941\u0930\u093E\u0926\u093E\u092C\u093E\u0926", nameEn: "Moradabad", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.8386, lon: 78.7733, tz: "Asia/Kolkata" },
  { id: "saharanpur", nameHi: "\u0938\u0939\u093E\u0930\u0928\u092A\u0941\u0930", nameEn: "Saharanpur", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 29.968, lon: 77.5552, tz: "Asia/Kolkata" },
  { id: "chitrakoot", nameHi: "\u091A\u093F\u0924\u094D\u0930\u0915\u0942\u091F", nameEn: "Chitrakoot", stateHi: "\u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Uttar Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.1778, lon: 80.8588, tz: "Asia/Kolkata" },
  // Rajasthan
  { id: "jaipur", nameHi: "\u091C\u092F\u092A\u0941\u0930", nameEn: "Jaipur", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.9124, lon: 75.7873, tz: "Asia/Kolkata" },
  { id: "jodhpur", nameHi: "\u091C\u094B\u0927\u092A\u0941\u0930", nameEn: "Jodhpur", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.2389, lon: 73.0243, tz: "Asia/Kolkata" },
  { id: "udaipur", nameHi: "\u0909\u0926\u092F\u092A\u0941\u0930", nameEn: "Udaipur", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.5854, lon: 73.7125, tz: "Asia/Kolkata" },
  { id: "kota", nameHi: "\u0915\u094B\u091F\u093E", nameEn: "Kota", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.2138, lon: 75.8648, tz: "Asia/Kolkata" },
  { id: "ajmer", nameHi: "\u0905\u091C\u092E\u0947\u0930", nameEn: "Ajmer", aliases: ["pushkar", "\u092A\u0941\u0937\u094D\u0915\u0930"], stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.4499, lon: 74.6399, tz: "Asia/Kolkata" },
  { id: "bikaner", nameHi: "\u092C\u0940\u0915\u093E\u0928\u0947\u0930", nameEn: "Bikaner", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 28.0229, lon: 73.3119, tz: "Asia/Kolkata" },
  { id: "dholpur", nameHi: "\u0927\u094C\u0932\u092A\u0941\u0930", nameEn: "Dholpur", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.7025, lon: 77.8934, tz: "Asia/Kolkata" },
  { id: "bharatpur", nameHi: "\u092D\u0930\u0924\u092A\u0941\u0930", nameEn: "Bharatpur", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 27.2152, lon: 77.503, tz: "Asia/Kolkata" },
  { id: "alwar", nameHi: "\u0905\u0932\u0935\u0930", nameEn: "Alwar", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 27.553, lon: 76.6346, tz: "Asia/Kolkata" },
  { id: "jaisalmer", nameHi: "\u091C\u0948\u0938\u0932\u092E\u0947\u0930", nameEn: "Jaisalmer", stateHi: "\u0930\u093E\u091C\u0938\u094D\u0925\u093E\u0928", stateEn: "Rajasthan", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.9157, lon: 70.9083, tz: "Asia/Kolkata" },
  // Uttarakhand, Himachal, J&K, Punjab, Haryana
  { id: "haridwar", nameHi: "\u0939\u0930\u093F\u0926\u094D\u0935\u093E\u0930", nameEn: "Haridwar", stateHi: "\u0909\u0924\u094D\u0924\u0930\u093E\u0916\u0902\u0921", stateEn: "Uttarakhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 29.9457, lon: 78.1642, tz: "Asia/Kolkata" },
  { id: "rishikesh", nameHi: "\u090B\u0937\u093F\u0915\u0947\u0936", nameEn: "Rishikesh", stateHi: "\u0909\u0924\u094D\u0924\u0930\u093E\u0916\u0902\u0921", stateEn: "Uttarakhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 30.0869, lon: 78.2676, tz: "Asia/Kolkata" },
  { id: "dehradun", nameHi: "\u0926\u0947\u0939\u0930\u093E\u0926\u0942\u0928", nameEn: "Dehradun", stateHi: "\u0909\u0924\u094D\u0924\u0930\u093E\u0916\u0902\u0921", stateEn: "Uttarakhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 30.3165, lon: 78.0322, tz: "Asia/Kolkata" },
  { id: "kedarnath", nameHi: "\u0915\u0947\u0926\u093E\u0930\u0928\u093E\u0925", nameEn: "Kedarnath", stateHi: "\u0909\u0924\u094D\u0924\u0930\u093E\u0916\u0902\u0921", stateEn: "Uttarakhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 30.7346, lon: 79.0669, tz: "Asia/Kolkata" },
  { id: "badrinath", nameHi: "\u092C\u0926\u094D\u0930\u0940\u0928\u093E\u0925", nameEn: "Badrinath", stateHi: "\u0909\u0924\u094D\u0924\u0930\u093E\u0916\u0902\u0921", stateEn: "Uttarakhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 30.7433, lon: 79.4938, tz: "Asia/Kolkata" },
  { id: "nainital", nameHi: "\u0928\u0948\u0928\u0940\u0924\u093E\u0932", nameEn: "Nainital", stateHi: "\u0909\u0924\u094D\u0924\u0930\u093E\u0916\u0902\u0921", stateEn: "Uttarakhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 29.3919, lon: 79.4542, tz: "Asia/Kolkata" },
  { id: "shimla", nameHi: "\u0936\u093F\u092E\u0932\u093E", nameEn: "Shimla", stateHi: "\u0939\u093F\u092E\u093E\u091A\u0932 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Himachal Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 31.1048, lon: 77.1734, tz: "Asia/Kolkata" },
  { id: "dharamshala", nameHi: "\u0927\u0930\u094D\u092E\u0936\u093E\u0932\u093E", nameEn: "Dharamshala", stateHi: "\u0939\u093F\u092E\u093E\u091A\u0932 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Himachal Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 32.219, lon: 76.3234, tz: "Asia/Kolkata" },
  { id: "jammu", nameHi: "\u091C\u092E\u094D\u092E\u0942", nameEn: "Jammu", aliases: ["katra", "\u0935\u0948\u0937\u094D\u0923\u094B \u0926\u0947\u0935\u0940"], stateHi: "\u091C\u092E\u094D\u092E\u0942 \u0914\u0930 \u0915\u0936\u094D\u092E\u0940\u0930", stateEn: "Jammu & Kashmir", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 32.7266, lon: 74.857, tz: "Asia/Kolkata" },
  { id: "srinagar", nameHi: "\u0936\u094D\u0930\u0940\u0928\u0917\u0930", nameEn: "Srinagar", stateHi: "\u091C\u092E\u094D\u092E\u0942 \u0914\u0930 \u0915\u0936\u094D\u092E\u0940\u0930", stateEn: "Jammu & Kashmir", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 34.0837, lon: 74.7973, tz: "Asia/Kolkata" },
  { id: "leh", nameHi: "\u0932\u0947\u0939", nameEn: "Leh", stateHi: "\u0932\u0926\u094D\u0926\u093E\u0916", stateEn: "Ladakh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 34.1526, lon: 77.5771, tz: "Asia/Kolkata" },
  { id: "amritsar", nameHi: "\u0905\u092E\u0943\u0924\u0938\u0930", nameEn: "Amritsar", stateHi: "\u092A\u0902\u091C\u093E\u092C", stateEn: "Punjab", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 31.634, lon: 74.8723, tz: "Asia/Kolkata" },
  { id: "ludhiana", nameHi: "\u0932\u0941\u0927\u093F\u092F\u093E\u0928\u093E", nameEn: "Ludhiana", stateHi: "\u092A\u0902\u091C\u093E\u092C", stateEn: "Punjab", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 30.901, lon: 75.8573, tz: "Asia/Kolkata" },
  { id: "chandigarh", nameHi: "\u091A\u0902\u0921\u0940\u0917\u0922\u093C", nameEn: "Chandigarh", stateHi: "\u091A\u0902\u0921\u0940\u0917\u0922\u093C", stateEn: "Chandigarh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 30.7333, lon: 76.7794, tz: "Asia/Kolkata" },
  { id: "kurukshetra", nameHi: "\u0915\u0941\u0930\u0941\u0915\u094D\u0937\u0947\u0924\u094D\u0930", nameEn: "Kurukshetra", stateHi: "\u0939\u0930\u093F\u092F\u093E\u0923\u093E", stateEn: "Haryana", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 29.9695, lon: 76.8783, tz: "Asia/Kolkata" },
  // Maharashtra, Gujarat, Goa
  { id: "mumbai", nameHi: "\u092E\u0941\u0902\u092C\u0908", nameEn: "Mumbai", aliases: ["bombay", "\u092C\u092E\u094D\u092C\u0908"], stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata" },
  { id: "pune", nameHi: "\u092A\u0941\u0923\u0947", nameEn: "Pune", stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 18.5204, lon: 73.8567, tz: "Asia/Kolkata" },
  { id: "nagpur", nameHi: "\u0928\u093E\u0917\u092A\u0941\u0930", nameEn: "Nagpur", stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 21.1458, lon: 79.0882, tz: "Asia/Kolkata" },
  { id: "nashik", nameHi: "\u0928\u093E\u0938\u093F\u0915", nameEn: "Nashik", aliases: ["trimbakeshwar", "\u0924\u094D\u0930\u094D\u092F\u0902\u092C\u0915\u0947\u0936\u094D\u0935\u0930"], stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 19.9975, lon: 73.7898, tz: "Asia/Kolkata" },
  { id: "chhatrapati_sambhajinagar", nameHi: "\u091B\u0924\u094D\u0930\u092A\u0924\u093F \u0938\u0902\u092D\u093E\u091C\u0940\u0928\u0917\u0930", nameEn: "Chhatrapati Sambhajinagar", aliases: ["aurangabad", "\u0914\u0930\u0902\u0917\u093E\u092C\u093E\u0926"], stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 19.8762, lon: 75.3433, tz: "Asia/Kolkata" },
  { id: "shirdi", nameHi: "\u0936\u093F\u0930\u0921\u0940", nameEn: "Shirdi", stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 19.7645, lon: 74.4762, tz: "Asia/Kolkata" },
  { id: "kolhapur", nameHi: "\u0915\u094B\u0932\u094D\u0939\u093E\u092A\u0941\u0930", nameEn: "Kolhapur", stateHi: "\u092E\u0939\u093E\u0930\u093E\u0937\u094D\u091F\u094D\u0930", stateEn: "Maharashtra", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 16.705, lon: 74.2433, tz: "Asia/Kolkata" },
  { id: "ahmedabad", nameHi: "\u0905\u0939\u092E\u0926\u093E\u092C\u093E\u0926", nameEn: "Ahmedabad", stateHi: "\u0917\u0941\u091C\u0930\u093E\u0924", stateEn: "Gujarat", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.0225, lon: 72.5714, tz: "Asia/Kolkata" },
  { id: "surat", nameHi: "\u0938\u0942\u0930\u0924", nameEn: "Surat", stateHi: "\u0917\u0941\u091C\u0930\u093E\u0924", stateEn: "Gujarat", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 21.1702, lon: 72.8311, tz: "Asia/Kolkata" },
  { id: "vadodara", nameHi: "\u0935\u0921\u094B\u0926\u0930\u093E", nameEn: "Vadodara", aliases: ["baroda"], stateHi: "\u0917\u0941\u091C\u0930\u093E\u0924", stateEn: "Gujarat", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.3072, lon: 73.1812, tz: "Asia/Kolkata" },
  { id: "rajkot", nameHi: "\u0930\u093E\u091C\u0915\u094B\u091F", nameEn: "Rajkot", stateHi: "\u0917\u0941\u091C\u0930\u093E\u0924", stateEn: "Gujarat", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.3039, lon: 70.8022, tz: "Asia/Kolkata" },
  { id: "dwarka", nameHi: "\u0926\u094D\u0935\u093E\u0930\u0915\u093E", nameEn: "Dwarka", stateHi: "\u0917\u0941\u091C\u0930\u093E\u0924", stateEn: "Gujarat", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.2442, lon: 68.9685, tz: "Asia/Kolkata" },
  { id: "somnath", nameHi: "\u0938\u094B\u092E\u0928\u093E\u0925", nameEn: "Somnath", stateHi: "\u0917\u0941\u091C\u0930\u093E\u0924", stateEn: "Gujarat", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 20.888, lon: 70.4012, tz: "Asia/Kolkata" },
  { id: "panaji", nameHi: "\u092A\u0923\u091C\u0940", nameEn: "Panaji", aliases: ["goa", "\u0917\u094B\u0935\u093E"], stateHi: "\u0917\u094B\u0935\u093E", stateEn: "Goa", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 15.4909, lon: 73.8278, tz: "Asia/Kolkata" },
  // Bihar, Jharkhand, Chhattisgarh, West Bengal, Odisha, Northeast
  { id: "patna", nameHi: "\u092A\u091F\u0928\u093E", nameEn: "Patna", aliases: ["pataliputra"], stateHi: "\u092C\u093F\u0939\u093E\u0930", stateEn: "Bihar", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.5941, lon: 85.1376, tz: "Asia/Kolkata" },
  { id: "gaya", nameHi: "\u0917\u092F\u093E", nameEn: "Gaya", aliases: ["bodhgaya", "\u092C\u094B\u0927\u0917\u092F\u093E"], stateHi: "\u092C\u093F\u0939\u093E\u0930", stateEn: "Bihar", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.7914, lon: 85.0002, tz: "Asia/Kolkata" },
  { id: "darbhanga", nameHi: "\u0926\u0930\u092D\u0902\u0917\u093E", nameEn: "Darbhanga", aliases: ["mithila", "\u092E\u093F\u0925\u093F\u0932\u093E"], stateHi: "\u092C\u093F\u0939\u093E\u0930", stateEn: "Bihar", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.1542, lon: 85.8918, tz: "Asia/Kolkata" },
  { id: "muzaffarpur", nameHi: "\u092E\u0941\u091C\u092B\u094D\u092B\u0930\u092A\u0941\u0930", nameEn: "Muzaffarpur", stateHi: "\u092C\u093F\u0939\u093E\u0930", stateEn: "Bihar", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.1209, lon: 85.3647, tz: "Asia/Kolkata" },
  { id: "ranchi", nameHi: "\u0930\u093E\u0902\u091A\u0940", nameEn: "Ranchi", stateHi: "\u091D\u093E\u0930\u0916\u0902\u0921", stateEn: "Jharkhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.3441, lon: 85.3096, tz: "Asia/Kolkata" },
  { id: "deoghar", nameHi: "\u0926\u0947\u0935\u0918\u0930", nameEn: "Deoghar", aliases: ["baidyanath", "\u0935\u0948\u0926\u094D\u092F\u0928\u093E\u0925"], stateHi: "\u091D\u093E\u0930\u0916\u0902\u0921", stateEn: "Jharkhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.4852, lon: 86.6948, tz: "Asia/Kolkata" },
  { id: "jamshedpur", nameHi: "\u091C\u092E\u0936\u0947\u0926\u092A\u0941\u0930", nameEn: "Jamshedpur", stateHi: "\u091D\u093E\u0930\u0916\u0902\u0921", stateEn: "Jharkhand", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.8046, lon: 86.2029, tz: "Asia/Kolkata" },
  { id: "raipur", nameHi: "\u0930\u093E\u092F\u092A\u0941\u0930", nameEn: "Raipur", stateHi: "\u091B\u0924\u094D\u0924\u0940\u0938\u0917\u0922\u093C", stateEn: "Chhattisgarh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 21.2514, lon: 81.6296, tz: "Asia/Kolkata" },
  { id: "bilaspur", nameHi: "\u092C\u093F\u0932\u093E\u0938\u092A\u0941\u0930", nameEn: "Bilaspur", stateHi: "\u091B\u0924\u094D\u0924\u0940\u0938\u0917\u0922\u093C", stateEn: "Chhattisgarh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.0797, lon: 82.1409, tz: "Asia/Kolkata" },
  { id: "kolkata", nameHi: "\u0915\u094B\u0932\u0915\u093E\u0924\u093E", nameEn: "Kolkata", aliases: ["calcutta", "\u0915\u0932\u0915\u0924\u094D\u0924\u093E"], stateHi: "\u092A\u0936\u094D\u091A\u093F\u092E \u092C\u0902\u0917\u093E\u0932", stateEn: "West Bengal", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 22.5726, lon: 88.3639, tz: "Asia/Kolkata" },
  { id: "siliguri", nameHi: "\u0938\u093F\u0932\u0940\u0917\u0941\u0921\u093C\u0940", nameEn: "Siliguri", stateHi: "\u092A\u0936\u094D\u091A\u093F\u092E \u092C\u0902\u0917\u093E\u0932", stateEn: "West Bengal", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.7271, lon: 88.3953, tz: "Asia/Kolkata" },
  { id: "bhubaneswar", nameHi: "\u092D\u0941\u0935\u0928\u0947\u0936\u094D\u0935\u0930", nameEn: "Bhubaneswar", stateHi: "\u0913\u0921\u093F\u0936\u093E", stateEn: "Odisha", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 20.2961, lon: 85.8245, tz: "Asia/Kolkata" },
  { id: "puri", nameHi: "\u092A\u0941\u0930\u0940", nameEn: "Puri", aliases: ["jagannath", "\u091C\u0917\u0928\u094D\u0928\u093E\u0925"], stateHi: "\u0913\u0921\u093F\u0936\u093E", stateEn: "Odisha", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 19.8135, lon: 85.8312, tz: "Asia/Kolkata" },
  { id: "guwahati", nameHi: "\u0917\u0941\u0935\u093E\u0939\u093E\u091F\u0940", nameEn: "Guwahati", aliases: ["kamakhya", "\u0915\u093E\u092E\u093E\u0916\u094D\u092F\u093E"], stateHi: "\u0905\u0938\u092E", stateEn: "Assam", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 26.1445, lon: 91.7362, tz: "Asia/Kolkata" },
  { id: "shillong", nameHi: "\u0936\u093F\u0932\u093E\u0902\u0917", nameEn: "Shillong", stateHi: "\u092E\u0947\u0918\u093E\u0932\u092F", stateEn: "Meghalaya", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 25.5788, lon: 91.8933, tz: "Asia/Kolkata" },
  { id: "gangtok", nameHi: "\u0917\u0902\u0917\u091F\u094B\u0915", nameEn: "Gangtok", stateHi: "\u0938\u093F\u0915\u094D\u0915\u093F\u092E", stateEn: "Sikkim", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 27.3389, lon: 88.6065, tz: "Asia/Kolkata" },
  { id: "imphal", nameHi: "\u0907\u092E\u094D\u092B\u093E\u0932", nameEn: "Imphal", stateHi: "\u092E\u0923\u093F\u092A\u0941\u0930", stateEn: "Manipur", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 24.817, lon: 93.9368, tz: "Asia/Kolkata" },
  { id: "agartala", nameHi: "\u0905\u0917\u0930\u0924\u0932\u093E", nameEn: "Agartala", stateHi: "\u0924\u094D\u0930\u093F\u092A\u0941\u0930\u093E", stateEn: "Tripura", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 23.8315, lon: 91.2868, tz: "Asia/Kolkata" },
  // South India
  { id: "bengaluru", nameHi: "\u092C\u0947\u0902\u0917\u0932\u0941\u0930\u0941", nameEn: "Bengaluru", aliases: ["bangalore", "\u092C\u0948\u0902\u0917\u0932\u094B\u0930"], stateHi: "\u0915\u0930\u094D\u0928\u093E\u091F\u0915", stateEn: "Karnataka", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 12.9716, lon: 77.5946, tz: "Asia/Kolkata" },
  { id: "mysuru", nameHi: "\u092E\u0948\u0938\u0942\u0930\u0941", nameEn: "Mysuru", aliases: ["mysore", "\u092E\u0948\u0938\u0942\u0930"], stateHi: "\u0915\u0930\u094D\u0928\u093E\u091F\u0915", stateEn: "Karnataka", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 12.2958, lon: 76.6394, tz: "Asia/Kolkata" },
  { id: "mangaluru", nameHi: "\u092E\u0902\u0917\u0932\u0941\u0930\u0941", nameEn: "Mangaluru", aliases: ["mangalore"], stateHi: "\u0915\u0930\u094D\u0928\u093E\u091F\u0915", stateEn: "Karnataka", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 12.9141, lon: 74.856, tz: "Asia/Kolkata" },
  { id: "udupi", nameHi: "\u0909\u0921\u0941\u092A\u0940", nameEn: "Udupi", stateHi: "\u0915\u0930\u094D\u0928\u093E\u091F\u0915", stateEn: "Karnataka", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 13.3409, lon: 74.7421, tz: "Asia/Kolkata" },
  { id: "hyderabad", nameHi: "\u0939\u0948\u0926\u0930\u093E\u092C\u093E\u0926", nameEn: "Hyderabad", stateHi: "\u0924\u0947\u0932\u0902\u0917\u093E\u0928\u093E", stateEn: "Telangana", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 17.385, lon: 78.4867, tz: "Asia/Kolkata" },
  { id: "tirupati", nameHi: "\u0924\u093F\u0930\u0941\u092A\u0924\u093F", nameEn: "Tirupati", stateHi: "\u0906\u0902\u0927\u094D\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Andhra Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 13.6288, lon: 79.4192, tz: "Asia/Kolkata" },
  { id: "visakhapatnam", nameHi: "\u0935\u093F\u0936\u093E\u0916\u093E\u092A\u0924\u094D\u0924\u0928\u092E", nameEn: "Visakhapatnam", aliases: ["vizag"], stateHi: "\u0906\u0902\u0927\u094D\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Andhra Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 17.6868, lon: 83.2185, tz: "Asia/Kolkata" },
  { id: "vijayawada", nameHi: "\u0935\u093F\u091C\u092F\u0935\u093E\u0921\u093C\u093E", nameEn: "Vijayawada", stateHi: "\u0906\u0902\u0927\u094D\u0930 \u092A\u094D\u0930\u0926\u0947\u0936", stateEn: "Andhra Pradesh", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 16.5062, lon: 80.648, tz: "Asia/Kolkata" },
  { id: "chennai", nameHi: "\u091A\u0947\u0928\u094D\u0928\u0908", nameEn: "Chennai", aliases: ["madras", "\u092E\u0926\u094D\u0930\u093E\u0938"], stateHi: "\u0924\u092E\u093F\u0932\u0928\u093E\u0921\u0941", stateEn: "Tamil Nadu", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 13.0827, lon: 80.2707, tz: "Asia/Kolkata" },
  { id: "madurai", nameHi: "\u092E\u0926\u0941\u0930\u0948", nameEn: "Madurai", stateHi: "\u0924\u092E\u093F\u0932\u0928\u093E\u0921\u0941", stateEn: "Tamil Nadu", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 9.9252, lon: 78.1198, tz: "Asia/Kolkata" },
  { id: "rameswaram", nameHi: "\u0930\u093E\u092E\u0947\u0936\u094D\u0935\u0930\u092E", nameEn: "Rameswaram", stateHi: "\u0924\u092E\u093F\u0932\u0928\u093E\u0921\u0941", stateEn: "Tamil Nadu", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 9.2876, lon: 79.3129, tz: "Asia/Kolkata" },
  { id: "kanchipuram", nameHi: "\u0915\u093E\u0902\u091A\u0940\u092A\u0941\u0930\u092E", nameEn: "Kanchipuram", stateHi: "\u0924\u092E\u093F\u0932\u0928\u093E\u0921\u0941", stateEn: "Tamil Nadu", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 12.8342, lon: 79.7036, tz: "Asia/Kolkata" },
  { id: "coimbatore", nameHi: "\u0915\u094B\u092F\u0902\u092C\u091F\u0942\u0930", nameEn: "Coimbatore", stateHi: "\u0924\u092E\u093F\u0932\u0928\u093E\u0921\u0941", stateEn: "Tamil Nadu", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 11.0168, lon: 76.9558, tz: "Asia/Kolkata" },
  { id: "kochi", nameHi: "\u0915\u094B\u091A\u094D\u091A\u093F", nameEn: "Kochi", aliases: ["cochin"], stateHi: "\u0915\u0947\u0930\u0932", stateEn: "Kerala", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 9.9312, lon: 76.2673, tz: "Asia/Kolkata" },
  { id: "thiruvananthapuram", nameHi: "\u0924\u093F\u0930\u0941\u0935\u0928\u0902\u0924\u092A\u0941\u0930\u092E", nameEn: "Thiruvananthapuram", aliases: ["trivandrum"], stateHi: "\u0915\u0947\u0930\u0932", stateEn: "Kerala", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 8.5241, lon: 76.9366, tz: "Asia/Kolkata" },
  { id: "puducherry", nameHi: "\u092A\u0941\u0926\u0941\u091A\u0947\u0930\u0940", nameEn: "Puducherry", aliases: ["pondicherry"], stateHi: "\u092A\u0941\u0926\u0941\u091A\u0947\u0930\u0940", stateEn: "Puducherry", countryHi: "\u092D\u093E\u0930\u0924", countryEn: "India", lat: 11.9416, lon: 79.8083, tz: "Asia/Kolkata" },
  // South Asia (Nepal, Sri Lanka, Bangladesh, etc.)
  { id: "kathmandu", nameHi: "\u0915\u093E\u0920\u092E\u093E\u0902\u0921\u0942", nameEn: "Kathmandu", aliases: ["pashupatinath"], stateHi: "\u092C\u093E\u0917\u092E\u0924\u0940", stateEn: "Bagmati", countryHi: "\u0928\u0947\u092A\u093E\u0932", countryEn: "Nepal", lat: 27.7172, lon: 85.324, tz: "Asia/Kathmandu" },
  { id: "janakpur", nameHi: "\u091C\u0928\u0915\u092A\u0941\u0930", nameEn: "Janakpur", stateHi: "\u092E\u0927\u0947\u0936", stateEn: "Madhesh", countryHi: "\u0928\u0947\u092A\u093E\u0932", countryEn: "Nepal", lat: 26.7288, lon: 85.9263, tz: "Asia/Kathmandu" },
  { id: "colombo", nameHi: "\u0915\u094B\u0932\u0902\u092C\u094B", nameEn: "Colombo", stateHi: "\u0935\u0947\u0938\u094D\u091F\u0930\u094D\u0928", stateEn: "Western", countryHi: "\u0936\u094D\u0930\u0940\u0932\u0902\u0915\u093E", countryEn: "Sri Lanka", lat: 6.9271, lon: 79.8612, tz: "Asia/Colombo" },
  { id: "dhaka", nameHi: "\u0922\u093E\u0915\u093E", nameEn: "Dhaka", stateHi: "\u0922\u093E\u0915\u093E", stateEn: "Dhaka", countryHi: "\u092C\u093E\u0902\u0917\u094D\u0932\u093E\u0926\u0947\u0936", countryEn: "Bangladesh", lat: 23.8103, lon: 90.4125, tz: "Asia/Dhaka" },
  { id: "thimphu", nameHi: "\u0925\u093F\u092E\u094D\u092A\u0942", nameEn: "Thimphu", stateHi: "\u0925\u093F\u092E\u094D\u092A\u0942", stateEn: "Thimphu", countryHi: "\u092D\u0942\u091F\u093E\u0928", countryEn: "Bhutan", lat: 27.4728, lon: 89.639, tz: "Asia/Thimphu" },
  // North America
  { id: "new_york", nameHi: "\u0928\u094D\u092F\u0942\u092F\u0949\u0930\u094D\u0915", nameEn: "New York", aliases: ["nyc", "\u0928\u094D\u092F\u0942 \u092F\u0949\u0930\u094D\u0915"], stateHi: "\u0928\u094D\u092F\u0942\u092F\u0949\u0930\u094D\u0915", stateEn: "New York", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 40.7128, lon: -74.006, tz: "America/New_York" },
  { id: "los_angeles", nameHi: "\u0932\u0949\u0938 \u090F\u0902\u091C\u0947\u0932\u093F\u0938", nameEn: "Los Angeles", aliases: ["la"], stateHi: "\u0915\u0948\u0932\u093F\u092B\u094B\u0930\u094D\u0928\u093F\u092F\u093E", stateEn: "California", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 34.0522, lon: -118.2437, tz: "America/Los_Angeles" },
  { id: "chicago", nameHi: "\u0936\u093F\u0915\u093E\u0917\u094B", nameEn: "Chicago", stateHi: "\u0907\u0932\u093F\u0928\u0949\u092F", stateEn: "Illinois", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 41.8781, lon: -87.6298, tz: "America/Chicago" },
  { id: "houston", nameHi: "\u0939\u094D\u092F\u0942\u0938\u094D\u091F\u0928", nameEn: "Houston", stateHi: "\u091F\u0947\u0915\u094D\u0938\u093E\u0938", stateEn: "Texas", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 29.7604, lon: -95.3698, tz: "America/Chicago" },
  { id: "dallas", nameHi: "\u0921\u0932\u093E\u0938", nameEn: "Dallas", stateHi: "\u091F\u0947\u0915\u094D\u0938\u093E\u0938", stateEn: "Texas", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 32.7767, lon: -96.797, tz: "America/Chicago" },
  { id: "san_francisco", nameHi: "\u0938\u0948\u0928 \u092B\u094D\u0930\u093E\u0902\u0938\u093F\u0938\u094D\u0915\u094B", nameEn: "San Francisco", aliases: ["bay area", "sf"], stateHi: "\u0915\u0948\u0932\u093F\u092B\u094B\u0930\u094D\u0928\u093F\u092F\u093E", stateEn: "California", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 37.7749, lon: -122.4194, tz: "America/Los_Angeles" },
  { id: "seattle", nameHi: "\u0938\u093F\u090F\u091F\u0932", nameEn: "Seattle", stateHi: "\u0935\u093E\u0936\u093F\u0902\u0917\u091F\u0928", stateEn: "Washington", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 47.6062, lon: -122.3321, tz: "America/Los_Angeles" },
  { id: "atlanta", nameHi: "\u0905\u091F\u0932\u093E\u0902\u091F\u093E", nameEn: "Atlanta", stateHi: "\u091C\u0949\u0930\u094D\u091C\u093F\u092F\u093E", stateEn: "Georgia", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 33.749, lon: -84.388, tz: "America/New_York" },
  { id: "miami", nameHi: "\u092E\u093F\u092F\u093E\u092E\u0940", nameEn: "Miami", stateHi: "\u092B\u094D\u0932\u094B\u0930\u093F\u0921\u093E", stateEn: "Florida", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 25.7617, lon: -80.1918, tz: "America/New_York" },
  { id: "boston", nameHi: "\u092C\u094B\u0938\u094D\u091F\u0928", nameEn: "Boston", stateHi: "\u092E\u0948\u0938\u093E\u091A\u0941\u0938\u0947\u091F\u094D\u0938", stateEn: "Massachusetts", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u094D\u092F \u0905\u092E\u0947\u0930\u093F\u0915\u093E", countryEn: "United States", lat: 42.3601, lon: -71.0589, tz: "America/New_York" },
  { id: "toronto", nameHi: "\u091F\u094B\u0930\u0902\u091F\u094B", nameEn: "Toronto", stateHi: "\u0913\u0928\u094D\u091F\u093E\u0930\u093F\u092F\u094B", stateEn: "Ontario", countryHi: "\u0915\u0928\u093E\u0921\u093E", countryEn: "Canada", lat: 43.6532, lon: -79.3832, tz: "America/Toronto" },
  { id: "vancouver", nameHi: "\u0935\u0948\u0902\u0915\u0942\u0935\u0930", nameEn: "Vancouver", stateHi: "\u092C\u094D\u0930\u093F\u091F\u093F\u0936 \u0915\u094B\u0932\u0902\u092C\u093F\u092F\u093E", stateEn: "British Columbia", countryHi: "\u0915\u0928\u093E\u0921\u093E", countryEn: "Canada", lat: 49.2827, lon: -123.1207, tz: "America/Vancouver" },
  { id: "mexico_city", nameHi: "\u092E\u0947\u0915\u094D\u0938\u093F\u0915\u094B \u0938\u093F\u091F\u0940", nameEn: "Mexico City", stateHi: "\u092E\u0947\u0915\u094D\u0938\u093F\u0915\u094B", stateEn: "Mexico City", countryHi: "\u092E\u0947\u0915\u094D\u0938\u093F\u0915\u094B", countryEn: "Mexico", lat: 19.4326, lon: -99.1332, tz: "America/Mexico_City" },
  // Europe
  { id: "london", nameHi: "\u0932\u0902\u0926\u0928", nameEn: "London", aliases: ["uk"], stateHi: "\u0907\u0902\u0917\u094D\u0932\u0948\u0902\u0921", stateEn: "England", countryHi: "\u092F\u0942\u0928\u093E\u0907\u091F\u0947\u0921 \u0915\u093F\u0902\u0917\u0921\u092E", countryEn: "United Kingdom", lat: 51.5074, lon: -0.1278, tz: "Europe/London" },
  { id: "birmingham", nameHi: "\u092C\u0930\u094D\u092E\u093F\u0902\u0918\u092E", nameEn: "Birmingham", stateHi: "\u0907\u0902\u0917\u094D\u0932\u0948\u0902\u0921", stateEn: "England", countryHi: "\u092F\u0942\u0928\u093E\u0907\u091F\u0947\u0921 \u0915\u093F\u0902\u0917\u0921\u092E", countryEn: "United Kingdom", lat: 52.4862, lon: -1.8904, tz: "Europe/London" },
  { id: "paris", nameHi: "\u092A\u0947\u0930\u093F\u0938", nameEn: "Paris", stateHi: "\u0907\u0932-\u0926-\u092B\u094D\u0930\u093E\u0902\u0938", stateEn: "Ile-de-France", countryHi: "\u092B\u094D\u0930\u093E\u0902\u0938", countryEn: "France", lat: 48.8566, lon: 2.3522, tz: "Europe/Paris" },
  { id: "berlin", nameHi: "\u092C\u0930\u094D\u0932\u093F\u0928", nameEn: "Berlin", stateHi: "\u092C\u0930\u094D\u0932\u093F\u0928", stateEn: "Berlin", countryHi: "\u091C\u0930\u094D\u092E\u0928\u0940", countryEn: "Germany", lat: 52.52, lon: 13.405, tz: "Europe/Berlin" },
  { id: "frankfurt", nameHi: "\u092B\u094D\u0930\u0948\u0902\u0915\u092B\u0930\u094D\u091F", nameEn: "Frankfurt", stateHi: "\u0939\u0947\u0938\u094D\u0938\u0947", stateEn: "Hesse", countryHi: "\u091C\u0930\u094D\u092E\u0928\u0940", countryEn: "Germany", lat: 50.1109, lon: 8.6821, tz: "Europe/Berlin" },
  { id: "amsterdam", nameHi: "\u090F\u092E\u094D\u0938\u094D\u091F\u0930\u094D\u0921\u092E", nameEn: "Amsterdam", stateHi: "\u0928\u0949\u0930\u094D\u0925 \u0939\u0949\u0932\u0948\u0902\u0921", stateEn: "North Holland", countryHi: "\u0928\u0940\u0926\u0930\u0932\u0948\u0902\u0921", countryEn: "Netherlands", lat: 52.3676, lon: 4.9041, tz: "Europe/Amsterdam" },
  { id: "zurich", nameHi: "\u091C\u094D\u092F\u0942\u0930\u093F\u0916", nameEn: "Zurich", stateHi: "\u091C\u094D\u092F\u0942\u0930\u093F\u0916", stateEn: "Zurich", countryHi: "\u0938\u094D\u0935\u093F\u091F\u094D\u091C\u0930\u0932\u0948\u0902\u0921", countryEn: "Switzerland", lat: 47.3769, lon: 8.5417, tz: "Europe/Zurich" },
  { id: "rome", nameHi: "\u0930\u094B\u092E", nameEn: "Rome", stateHi: "\u0932\u093E\u091C\u093C\u093F\u092F\u094B", stateEn: "Lazio", countryHi: "\u0907\u091F\u0932\u0940", countryEn: "Italy", lat: 41.9028, lon: 12.4964, tz: "Europe/Rome" },
  { id: "madrid", nameHi: "\u092E\u0948\u0921\u094D\u0930\u093F\u0921", nameEn: "Madrid", stateHi: "\u092E\u0948\u0921\u094D\u0930\u093F\u0921", stateEn: "Madrid", countryHi: "\u0938\u094D\u092A\u0947\u0928", countryEn: "Spain", lat: 40.4168, lon: -3.7038, tz: "Europe/Madrid" },
  { id: "moscow", nameHi: "\u092E\u0949\u0938\u094D\u0915\u094B", nameEn: "Moscow", stateHi: "\u092E\u0949\u0938\u094D\u0915\u094B", stateEn: "Moscow", countryHi: "\u0930\u0942\u0938", countryEn: "Russia", lat: 55.7558, lon: 37.6173, tz: "Europe/Moscow" },
  // Middle East, Asia-Pacific, Oceania, Africa, South America
  { id: "dubai", nameHi: "\u0926\u0941\u092C\u0908", nameEn: "Dubai", stateHi: "\u0926\u0941\u092C\u0908", stateEn: "Dubai", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0905\u0930\u092C \u0905\u092E\u0940\u0930\u093E\u0924", countryEn: "United Arab Emirates", lat: 25.2048, lon: 55.2708, tz: "Asia/Dubai" },
  { id: "abu_dhabi", nameHi: "\u0905\u092C\u0942 \u0927\u093E\u092C\u0940", nameEn: "Abu Dhabi", stateHi: "\u0905\u092C\u0942 \u0927\u093E\u092C\u0940", stateEn: "Abu Dhabi", countryHi: "\u0938\u0902\u092F\u0941\u0915\u094D\u0924 \u0905\u0930\u092C \u0905\u092E\u0940\u0930\u093E\u0924", countryEn: "United Arab Emirates", lat: 24.4539, lon: 54.3773, tz: "Asia/Dubai" },
  { id: "doha", nameHi: "\u0926\u094B\u0939\u093E", nameEn: "Doha", stateHi: "\u0926\u094B\u0939\u093E", stateEn: "Doha", countryHi: "\u0915\u0924\u0930", countryEn: "Qatar", lat: 25.2854, lon: 51.531, tz: "Asia/Qatar" },
  { id: "muscat", nameHi: "\u092E\u0938\u094D\u0915\u091F", nameEn: "Muscat", stateHi: "\u092E\u0938\u094D\u0915\u091F", stateEn: "Muscat", countryHi: "\u0913\u092E\u093E\u0928", countryEn: "Oman", lat: 23.588, lon: 58.3829, tz: "Asia/Muscat" },
  { id: "singapore", nameHi: "\u0938\u093F\u0902\u0917\u093E\u092A\u0941\u0930", nameEn: "Singapore", stateHi: "\u0938\u093F\u0902\u0917\u093E\u092A\u0941\u0930", stateEn: "Singapore", countryHi: "\u0938\u093F\u0902\u0917\u093E\u092A\u0941\u0930", countryEn: "Singapore", lat: 1.3521, lon: 103.8198, tz: "Asia/Singapore" },
  { id: "kuala_lumpur", nameHi: "\u0915\u0941\u0906\u0932\u093E\u0932\u0902\u092A\u0941\u0930", nameEn: "Kuala Lumpur", stateHi: "\u0915\u0941\u0906\u0932\u093E\u0932\u0902\u092A\u0941\u0930", stateEn: "Kuala Lumpur", countryHi: "\u092E\u0932\u0947\u0936\u093F\u092F\u093E", countryEn: "Malaysia", lat: 3.139, lon: 101.6869, tz: "Asia/Kuala_Lumpur" },
  { id: "bangkok", nameHi: "\u092C\u0948\u0902\u0915\u0949\u0915", nameEn: "Bangkok", stateHi: "\u092C\u0948\u0902\u0915\u0949\u0915", stateEn: "Bangkok", countryHi: "\u0925\u093E\u0908\u0932\u0948\u0902\u0921", countryEn: "Thailand", lat: 13.7563, lon: 100.5018, tz: "Asia/Bangkok" },
  { id: "bali", nameHi: "\u092C\u093E\u0932\u0940 (\u0926\u0947\u0928\u092A\u0938\u093E\u0930)", nameEn: "Bali", aliases: ["denpasar"], stateHi: "\u092C\u093E\u0932\u0940", stateEn: "Bali", countryHi: "\u0907\u0902\u0921\u094B\u0928\u0947\u0936\u093F\u092F\u093E", countryEn: "Indonesia", lat: -8.6705, lon: 115.2126, tz: "Asia/Makassar" },
  { id: "hong_kong", nameHi: "\u0939\u093E\u0902\u0917\u0915\u093E\u0902\u0917", nameEn: "Hong Kong", stateHi: "\u0939\u093E\u0902\u0917\u0915\u093E\u0902\u0917", stateEn: "Hong Kong", countryHi: "\u091A\u0940\u0928", countryEn: "China", lat: 22.3193, lon: 114.1694, tz: "Asia/Hong_Kong" },
  { id: "tokyo", nameHi: "\u091F\u094B\u0915\u094D\u092F\u094B", nameEn: "Tokyo", stateHi: "\u091F\u094B\u0915\u094D\u092F\u094B", stateEn: "Tokyo", countryHi: "\u091C\u093E\u092A\u093E\u0928", countryEn: "Japan", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
  { id: "sydney", nameHi: "\u0938\u093F\u0921\u0928\u0940", nameEn: "Sydney", stateHi: "\u0928\u094D\u092F\u0942 \u0938\u093E\u0909\u0925 \u0935\u0947\u0932\u094D\u0938", stateEn: "New South Wales", countryHi: "\u0911\u0938\u094D\u091F\u094D\u0930\u0947\u0932\u093F\u092F\u093E", countryEn: "Australia", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney" },
  { id: "melbourne", nameHi: "\u092E\u0947\u0932\u092C\u0930\u094D\u0928", nameEn: "Melbourne", stateHi: "\u0935\u093F\u0915\u094D\u091F\u094B\u0930\u093F\u092F\u093E", stateEn: "Victoria", countryHi: "\u0911\u0938\u094D\u091F\u094D\u0930\u0947\u0932\u093F\u092F\u093E", countryEn: "Australia", lat: -37.8136, lon: 144.9631, tz: "Australia/Melbourne" },
  { id: "auckland", nameHi: "\u0911\u0915\u0932\u0948\u0902\u0921", nameEn: "Auckland", stateHi: "\u0911\u0915\u0932\u0948\u0902\u0921", stateEn: "Auckland", countryHi: "\u0928\u094D\u092F\u0942\u091C\u0940\u0932\u0948\u0902\u0921", countryEn: "New Zealand", lat: -36.8485, lon: 174.7633, tz: "Pacific/Auckland" },
  { id: "suva", nameHi: "\u0938\u0941\u0935\u093E", nameEn: "Suva", stateHi: "\u0938\u0947\u0902\u091F\u094D\u0930\u0932", stateEn: "Central", countryHi: "\u092B\u093F\u091C\u0940", countryEn: "Fiji", lat: -18.1248, lon: 178.4501, tz: "Pacific/Fiji" },
  { id: "port_louis", nameHi: "\u092A\u094B\u0930\u094D\u091F \u0932\u0941\u0907\u0938", nameEn: "Port Louis", aliases: ["mauritius", "\u092E\u0949\u0930\u0940\u0936\u0938"], stateHi: "\u092A\u094B\u0930\u094D\u091F \u0932\u0941\u0907\u0938", stateEn: "Port Louis", countryHi: "\u092E\u0949\u0930\u0940\u0936\u0938", countryEn: "Mauritius", lat: -20.1609, lon: 57.5012, tz: "Indian/Mauritius" },
  { id: "nairobi", nameHi: "\u0928\u0948\u0930\u094B\u092C\u0940", nameEn: "Nairobi", stateHi: "\u0928\u0948\u0930\u094B\u092C\u0940", stateEn: "Nairobi", countryHi: "\u0915\u0947\u0928\u094D\u092F\u093E", countryEn: "Kenya", lat: -1.2921, lon: 36.8219, tz: "Africa/Nairobi" },
  { id: "johannesburg", nameHi: "\u091C\u094B\u0939\u093E\u0928\u094D\u0938\u092C\u0930\u094D\u0917", nameEn: "Johannesburg", stateHi: "\u0917\u094C\u091F\u0947\u0902\u0917", stateEn: "Gauteng", countryHi: "\u0926\u0915\u094D\u0937\u093F\u0923 \u0905\u092B\u094D\u0930\u0940\u0915\u093E", countryEn: "South Africa", lat: -26.2041, lon: 28.0473, tz: "Africa/Johannesburg" },
  { id: "sao_paulo", nameHi: "\u0938\u093E\u0913 \u092A\u093E\u0913\u0932\u094B", nameEn: "Sao Paulo", stateHi: "\u0938\u093E\u0913 \u092A\u093E\u0913\u0932\u094B", stateEn: "Sao Paulo", countryHi: "\u092C\u094D\u0930\u093E\u091C\u0940\u0932", countryEn: "Brazil", lat: -23.5505, lon: -46.6333, tz: "America/Sao_Paulo" },
  { id: "georgetown", nameHi: "\u091C\u0949\u0930\u094D\u091C\u091F\u093E\u0909\u0928", nameEn: "Georgetown", aliases: ["guyana"], stateHi: "\u0921\u0947\u092E\u0947\u0930\u093E", stateEn: "Demerara", countryHi: "\u0917\u0941\u092F\u093E\u0928\u093E", countryEn: "Guyana", lat: 6.8013, lon: -58.1551, tz: "America/Guyana" }
];

// src/engine/locations.ts
function normalizeQuery(q) {
  return q.toLowerCase().trim().normalize("NFKC").replace(/\s+/g, " ");
}
function scoreMatch(item, q) {
  const en = item.nameEn.toLowerCase();
  const hi = item.nameHi.toLowerCase();
  const aliases = (item.aliases || []).map((a) => a.toLowerCase());
  if (en === q || hi === q || aliases.includes(q)) return 100;
  if (en.startsWith(q) || hi.startsWith(q) || aliases.some((a) => a.startsWith(q))) return 85;
  if (en.includes(q) || hi.includes(q) || aliases.some((a) => a.includes(q))) return 70;
  if (item.stateEn.toLowerCase().includes(q) || item.stateHi.toLowerCase().includes(q)) return 40;
  if (item.countryEn.toLowerCase().includes(q) || item.countryHi.toLowerCase().includes(q)) return 25;
  return 0;
}
function searchLocations(query, limit = 25) {
  const safeLimit = Math.max(1, Math.min(100, limit));
  if (!query || query.trim() === "") {
    return WORLD_LOCATIONS.slice(0, safeLimit);
  }
  const q = normalizeQuery(query);
  const scored = WORLD_LOCATIONS.map((item) => ({ item, score: scoreMatch(item, q) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.item.nameEn.localeCompare(b.item.nameEn));
  return scored.slice(0, safeLimit).map((x) => x.item);
}
async function searchLocationsWithFallback(query, limit = 25) {
  const local = searchLocations(query, limit);
  if (local.length >= Math.min(3, limit) || !query.trim() || process.env.NOMINATIM_ENABLED === "false") {
    return local;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=${Math.min(10, limit)}&q=${encodeURIComponent(query.trim())}`;
    const resp = await fetch(url, {
      headers: { "User-Agent": "JyotishamDrikPanchangEngine/3.0 (https://engine.jyotisham.dgmine.in)" },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!resp.ok) return local;
    const rows = await resp.json();
    const seenIds = new Set(local.map((l) => l.id));
    const extras = [];
    for (const r of rows) {
      const lat = parseFloat(r.lat);
      const lon = parseFloat(r.lon);
      if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
      const addr = r.address || {};
      const nameEn = addr.city || addr.town || addr.village || addr.county || r.name || r.display_name?.split(",")[0] || query;
      const id = `osm_${r.place_id}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const tz = resolveTimezone(lat, lon);
      extras.push({
        id,
        nameHi: nameEn,
        nameEn,
        stateHi: addr.state || "",
        stateEn: addr.state || "",
        countryHi: addr.country || "",
        countryEn: addr.country || "",
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        tz
      });
    }
    return [...local, ...extras].slice(0, limit);
  } catch {
    return local;
  }
}
function resolveTimezone(lat, lon) {
  try {
    const zones = find(lat, lon);
    if (zones && zones.length > 0) {
      return zones[0];
    }
  } catch {
  }
  const offsetHours = Math.round(lon / 15);
  if (offsetHours === 0) return "UTC";
  const sign = offsetHours > 0 ? "-" : "+";
  return `Etc/GMT${sign}${Math.abs(offsetHours)}`;
}

// src/routes/panchangRoutes.ts
var SimpleLruCache = class {
  constructor(maxEntries, ttlMs) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
    this.map = /* @__PURE__ */ new Map();
  }
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }
  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    while (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== void 0) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
  size() {
    return this.map.size;
  }
};
var CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 6 * 60 * 60 * 1e3);
var CACHE_MAX = Number(process.env.CACHE_MAX_ENTRIES || 1e3);
var cache = new SimpleLruCache(CACHE_MAX, CACHE_TTL_MS);
function parseCoords(req) {
  const latRaw = req.query.lat;
  const lonRaw = req.query.lon;
  const tzRaw = req.query.tz;
  const nameRaw = req.query.name;
  const lat = latRaw !== void 0 ? parseFloat(latRaw) : 28.6139;
  const lon = lonRaw !== void 0 ? parseFloat(lonRaw) : 77.209;
  if (Number.isNaN(lat) || lat < -90 || lat > 90) {
    return { error: "Invalid lat parameter (must be between -90 and 90)" };
  }
  if (Number.isNaN(lon) || lon < -180 || lon > 180) {
    return { error: "Invalid lon parameter (must be between -180 and 180)" };
  }
  const tz = tzRaw && tzRaw.trim() ? tzRaw.trim() : resolveTimezone(lat, lon);
  if (!isValidTimezone(tz)) {
    return { error: `Invalid IANA timezone: ${tz}` };
  }
  const name = nameRaw ? nameRaw.trim().slice(0, 120) : void 0;
  return { lat, lon, tz, name };
}
function roundCoord(val) {
  return val.toFixed(2);
}
function createPanchangRouter() {
  const router = Router();
  router.get("/health", (_req, res) => {
    const now = /* @__PURE__ */ new Date();
    res.json({
      status: "healthy",
      service: "Jyotisham Drik Panchang Calculation Engine & REST API",
      version: "3.0.0",
      ephemeris: "astronomy-engine (2.1.x VSOP87/ELP2000)",
      ayanamsha: "Lahiri Chitrapaksha (IAE / SE_SIDM_LAHIRI, dynamic J2000 + precession + nutation)",
      nodeMethod: "True Lunar Ascending Node (Meeus Ch. 47) + Mean Node reference",
      sunriseStandard: "Upper limb + atmospheric refraction (-0.8333\xB0)",
      locationsIndexed: WORLD_LOCATIONS.length,
      cacheEntries: cache.size(),
      utcTime: now.toISOString(),
      istTime: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: true })
    });
  });
  router.get("/locations/search", async (req, res) => {
    try {
      const q = (req.query.q || "").trim();
      const limitRaw = parseInt(req.query.limit || "25", 10);
      const limit = Number.isNaN(limitRaw) ? 25 : Math.max(1, Math.min(100, limitRaw));
      const results = await searchLocationsWithFallback(q, limit);
      res.json({
        success: true,
        query: q,
        count: results.length,
        data: results
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err?.message || "Location search failed" });
    }
  });
  router.get("/daily", (req, res) => {
    try {
      const parsed = parseCoords(req);
      if ("error" in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const dateRaw = req.query.date?.trim();
      const date = dateRaw || getLocalDateStr(/* @__PURE__ */ new Date(), parsed.tz);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ success: false, error: "Invalid date format (expected YYYY-MM-DD)" });
      }
      const key = `daily|${date}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}|${parsed.name || ""}`;
      const cached = cache.get(key);
      if (cached) {
        return res.json({ success: true, cached: true, data: cached });
      }
      const data = calculatePanchang({
        date,
        lat: parsed.lat,
        lon: parsed.lon,
        tz: parsed.tz,
        locationName: parsed.name
      });
      cache.set(key, data);
      return res.json({ success: true, cached: false, data });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || "Daily panchang calculation failed" });
    }
  });
  router.get("/rahu-week", (req, res) => {
    try {
      const parsed = parseCoords(req);
      if ("error" in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const dateRaw = req.query.date?.trim();
      const dateStr = dateRaw || getLocalDateStr(/* @__PURE__ */ new Date(), parsed.tz);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return res.status(400).json({ success: false, error: "Invalid date format (expected YYYY-MM-DD)" });
      }
      const midUtc = getLocalMidnightUtc(dateStr, parsed.tz);
      const wd = getLocalWeekday(midUtc, parsed.tz);
      const sundayDateStr = addDaysToDateStr(dateStr, -wd);
      const key = `rahu-week|${sundayDateStr}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}`;
      const cached = cache.get(key);
      if (cached) {
        return res.json({ success: true, cached: true, timezone: parsed.tz, weekStart: sundayDateStr, data: cached });
      }
      const weekData = [];
      for (let i = 0; i < 7; i++) {
        const dStr = addDaysToDateStr(sundayDateStr, i);
        const day = calculatePanchang({ date: dStr, lat: parsed.lat, lon: parsed.lon, tz: parsed.tz });
        weekData.push({
          date: dStr,
          weekday: day.meta.weekday,
          weekdayHi: day.meta.weekdayHi,
          sunrise: day.sun.sunrise,
          sunset: day.sun.sunset,
          rahuKaal: day.muhurat.rahuKaal,
          yamaganda: day.muhurat.yamaganda,
          gulika: day.muhurat.gulika
        });
      }
      cache.set(key, weekData);
      return res.json({ success: true, cached: false, timezone: parsed.tz, weekStart: sundayDateStr, data: weekData });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || "Rahu week calculation failed" });
    }
  });
  router.get("/panchak", (req, res) => {
    try {
      const parsed = parseCoords(req);
      if ("error" in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const monthRaw = req.query.month?.trim();
      const month = monthRaw || getLocalDateStr(/* @__PURE__ */ new Date(), parsed.tz).slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ success: false, error: "Invalid month format (expected YYYY-MM)" });
      }
      const key = `panchak|${month}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}`;
      const cached = cache.get(key);
      if (cached) {
        return res.json({ success: true, cached: true, month, timezone: parsed.tz, count: cached.length, data: cached });
      }
      const data = scanPanchak(month, { lat: parsed.lat, lon: parsed.lon, tz: parsed.tz });
      cache.set(key, data);
      return res.json({ success: true, cached: false, month, timezone: parsed.tz, count: data.length, data });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || "Panchak scan failed" });
    }
  });
  router.get("/bhadra", (req, res) => {
    try {
      const parsed = parseCoords(req);
      if ("error" in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const monthRaw = req.query.month?.trim();
      const month = monthRaw || getLocalDateStr(/* @__PURE__ */ new Date(), parsed.tz).slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ success: false, error: "Invalid month format (expected YYYY-MM)" });
      }
      const key = `bhadra|${month}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}`;
      const cached = cache.get(key);
      if (cached) {
        return res.json({ success: true, cached: true, month, timezone: parsed.tz, count: cached.length, data: cached });
      }
      const data = scanBhadra(month, { lat: parsed.lat, lon: parsed.lon, tz: parsed.tz });
      cache.set(key, data);
      return res.json({ success: true, cached: false, month, timezone: parsed.tz, count: data.length, data });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || "Bhadra scan failed" });
    }
  });
  return router;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3e3);
  const defaultOrigins = [
    "https://shrisanatanam.com",
    "https://www.shrisanatanam.com",
    "https://engine.jyotisham.dgmine.in",
    "http://localhost:3000",
    "http://localhost:5173"
  ];
  const envOrigins = (process.env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  const allowedOrigins = envOrigins.length > 0 ? envOrigins : defaultOrigins;
  const allowAll = allowedOrigins.includes("*");
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowAll || process.env.NODE_ENV !== "production") {
        return callback(null, true);
      }
      if (allowedOrigins.some((allowed) => origin === allowed || origin.endsWith(`.${allowed.replace(/^https?:\/\//, "")}`))) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ["GET", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  }));
  app.use(express.json());
  app.use("/panchang", createPanchangRouter());
  const distDir = path.join(__dirname, "dist");
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.json({
        service: "Jyotisham Drik Panchang Calculation Engine & REST API",
        health: "/panchang/health",
        daily: "/panchang/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata"
      });
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Jyotisham Drik Panchang Engine & REST API listening on port ${PORT}`);
  });
}
startServer();
