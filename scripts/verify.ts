/**
 * Strict QA & Astronomical Audit Test Suite (`npm test`)
 * Tests Morena (2026-12-30 & 2026-12-27), New York (2026-12-30),
 * Monthly Panchak & Bhadra (2026-12), Locations (Hindi & English), geo-tz,
 * Dual Time formatting, and full frontend data-contract parity.
 */

import assert from 'node:assert/strict';
import { calculatePanchang, scanBhadra, scanPanchak } from '../src/engine/panchangEngine.js';
import { resolveTimezone, searchLocations } from '../src/engine/locations.js';

let passed = 0;
let failed = 0;

function check(label: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  } catch (err: any) {
    failed++;
    console.error(`  [FAIL] ${label} -> ${err.message}`);
  }
}

function assertDualTime(dt: any, label: string) {
  assert.ok(dt && typeof dt === 'object', `${label} missing`);
  assert.match(dt.standard, /^\d{2}:\d{2}:\d{2}\s(AM|PM)$/, `${label}.standard invalid: ${dt.standard}`);
  assert.match(dt.iso, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/, `${label}.iso invalid: ${dt.iso}`);
  assert.match(dt.vedic, /^\d{2}\sघटी\s\d{2}\sपल\s\d{2}\sविपल$/, `${label}.vedic invalid: ${dt.vedic}`);
  assert.equal(typeof dt.nextDay, 'boolean', `${label}.nextDay missing`);
}

console.log('=== JYOTISHAM DRIK PANCHANG ENGINE v3.0 — STRICT AUDIT SUITE ===\n');

const dailyCases = [
  { name: 'Morena, MP (India)', date: '2026-12-30', lat: 26.50, lon: 78.00, tz: 'Asia/Kolkata' },
  { name: 'Morena, MP (India)', date: '2026-12-27', lat: 26.50, lon: 78.00, tz: 'Asia/Kolkata' },
  { name: 'New York, USA',      date: '2026-12-30', lat: 40.71, lon: -74.01, tz: 'America/New_York' }
];

for (const tc of dailyCases) {
  console.log(`\n>> Daily Panchang: ${tc.name} | ${tc.date} | ${tc.tz}`);
  const d = calculatePanchang({ ...tc, locationName: tc.name });

  console.log(`   Ayanamsha : ${d.meta.ayanamsha.formatted} (${d.meta.ayanamsha.decimal}°)`);
  console.log(`   Sunrise   : ${d.sun.sunrise.standard} | ${d.sun.sunrise.iso} | ${d.sun.sunrise.vedic}`);
  console.log(`   Sunset    : ${d.sun.sunset.standard} | ${d.sun.sunset.vedic} | DinKaal: ${d.sun.dinKaal.standard} (${d.sun.dinKaal.vedic})`);
  console.log(`   Moon      : ${d.moon.moonRashi} (${d.moon.degreeStr}) | Illum: ${d.moon.illumination} | Paksha: ${d.moon.paksha}`);
  console.log(`   MoonRise  : ${d.moon.moonrise?.label || 'None'} | MoonSet: ${d.moon.moonset?.label || 'None'}`);
  console.log(`   Samvat    : Vikram ${d.samvat.vikram} (${d.samvat.vikramSamvatsar}) | Shaka ${d.samvat.shaka} (${d.samvat.shakaSamvatsar}) | Kali ${d.samvat.kali} | ${d.samvat.purnimantMaas} / ${d.samvat.amantMaas} | ${d.samvat.ayan} | ${d.samvat.ritu}`);
  console.log(`   Tithis    : ${d.panchang.tithi.map(t => `${t.fullNameHi} [${t.start.label} -> ${t.end.label}]`).join(' ; ')}`);
  console.log(`   Nakshatras: ${d.panchang.nakshatra.map(n => `${n.nameHi} P${n.pada} [${n.start.label} -> ${n.end.label}]`).join(' ; ')}`);
  console.log(`   Yogas     : ${d.panchang.yoga.map(y => `${y.nameHi} [${y.start.label} -> ${y.end.label}]`).join(' ; ')}`);
  console.log(`   Karans    : ${d.panchang.karan.map(k => `${k.nameHi}${k.isBhadra ? '(BHADRA)' : ''} [${k.start.label} -> ${k.end.label}]`).join(' ; ')}`);
  console.log(`   Rahu Kaal : ${d.muhurat.rahuKaal.start.standard} - ${d.muhurat.rahuKaal.end.standard} | Vedic: ${d.muhurat.rahuKaal.start.vedic} - ${d.muhurat.rahuKaal.end.vedic}`);
  console.log(`   Abhijit   : ${d.muhurat.abhijit.start.standard} - ${d.muhurat.abhijit.end.standard} (Wed caution: ${d.muhurat.abhijit.wednesdayCaution})`);
  console.log(`   Lagna SR  : ${d.lagna.currentLagnaRashi} (${d.lagna.sunriseDegree}°) | Sun Sid: ${d.sun.siderealLongitude}° | Transitions: ${d.lagna.transitions.length}`);
  console.log(`   Planets   : ${d.planets.map(p => `${p.shortHi}:${p.rashiHi}(${p.degreeStr})${p.isRetrograde ? 'R' : ''}`).join(' | ')}`);
  console.log(`   Festivals : ${d.festivals.map(f => f.nameHi).join(', ') || 'None'}`);

  check(`${tc.name} ${tc.date}: Dynamic Lahiri ayanamsha ~24.237°`, () => {
    assert.ok(d.meta.ayanamsha.decimal > 24.20 && d.meta.ayanamsha.decimal < 24.27);
  });
  check(`${tc.name} ${tc.date}: DualTime valid on sun/muhurat/tithi/nakshatra/lagna`, () => {
    assertDualTime(d.sun.sunrise, 'sunrise');
    assertDualTime(d.sun.sunset, 'sunset');
    assertDualTime(d.muhurat.rahuKaal.start, 'rahuKaal.start');
    assertDualTime(d.muhurat.rahuKaal.end, 'rahuKaal.end');
    assertDualTime(d.muhurat.abhijit.start, 'abhijit.start');
    assertDualTime(d.panchang.tithi[0].end, 'tithi[0].end');
    assertDualTime(d.panchang.nakshatra[0].end, 'nakshatra[0].end');
    assertDualTime(d.hora.sunriseToSunrise[23].end, 'hora[23].end');
    assertDualTime(d.choghadiya.night[7].end, 'choghadiya.night[7].end');
    assertDualTime(d.lagna.transitions[0].start, 'lagna[0].start');
  });
  check(`${tc.name} ${tc.date}: Sunrise Lagna matches Sun longitude within 2°`, () => {
    const diff = Math.abs(((d.lagna.sunriseDegree - d.sun.siderealLongitude + 540) % 360) - 180);
    assert.ok(diff < 2.0, `Lagna-Sun diff too large: ${diff.toFixed(3)}°`);
  });
  check(`${tc.name} ${tc.date}: Hora (24+24), Choghadiya (8+8), Do Ghati (30), Planets (9), Lagna (>=12)`, () => {
    assert.equal(d.hora.sunriseToSunrise.length, 24);
    assert.equal(d.hora.midnightToMidnight.length, 24);
    assert.equal(d.choghadiya.day.length, 8);
    assert.equal(d.choghadiya.night.length, 8);
    assert.equal(d.muhurat.doGhati.length, 30);
    assert.equal(d.planets.length, 9);
    assert.ok(d.lagna.transitions.length >= 12);
  });
  check(`${tc.name} ${tc.date}: Rahu is NOT hardcoded Sun+180°`, () => {
    const sun = d.planets.find(p => p.planetEn === 'Sun')!;
    const rahu = d.planets.find(p => p.planetEn === 'Rahu')!;
    const ketu = d.planets.find(p => p.planetEn === 'Ketu')!;
    const sunOppDiff = Math.abs(((rahu.siderealLongitude - (sun.siderealLongitude + 180) + 540) % 360) - 180);
    assert.ok(sunOppDiff > 5, `Rahu looks fake (too close to Sun+180): ${sunOppDiff}`);
    const rkDiff = Math.abs(((ketu.siderealLongitude - (rahu.siderealLongitude + 180) + 540) % 360) - 180);
    assert.ok(rkDiff < 0.01, `Ketu must be opposite Rahu: ${rkDiff}`);
  });
  check(`${tc.name} ${tc.date}: shareText contains all required Hindi sections & URL`, () => {
    const must = [
      'दुष्टमुहूर्त', 'कंटक', 'यमघण्ट', 'कुलिक', 'कालवेला/अर्द्धयाम',
      'यमगण्ड', 'गुलिक काल', 'दिशा शूल', 'राहु काल', 'ताराबल', 'चन्द्रबल',
      'https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang'
    ];
    for (const token of must) {
      assert.ok(d.shareText.includes(token), `shareText missing: ${token}`);
    }
  });
}

console.log('\n>> Monthly Panchak Scan: 2026-12 (Morena, MP)');
const panchak = scanPanchak('2026-12', { lat: 26.50, lon: 78.00, tz: 'Asia/Kolkata' });
for (const p of panchak) {
  console.log(`   ${p.type} | ${p.startDate} (${p.startWeekdayHi}) ${p.start.standard} [${p.start.vedic}] -> ${p.endDate} (${p.endWeekdayHi}) ${p.end.standard} | ${p.durationHours}h`);
}
check('Panchak 2026-12 finds real Moon 300°-360° interval(s) (~100-135h each)', () => {
  assert.ok(panchak.length >= 1);
  for (const p of panchak) {
    assert.ok(p.durationHours > 95 && p.durationHours < 140, `Unrealistic Panchak duration: ${p.durationHours}h`);
    assertDualTime(p.start, 'panchak.start');
    assertDualTime(p.end, 'panchak.end');
  }
});

console.log('\n>> Monthly Bhadra Scan: 2026-12 (Morena, MP)');
const bhadra = scanBhadra('2026-12', { lat: 26.50, lon: 78.00, tz: 'Asia/Kolkata' });
for (const b of bhadra) {
  console.log(`   ${b.date} (${b.weekdayHi}) ${b.start.standard} -> ${b.endDate} ${b.end.standard} | ${b.tithiHi} | Moon:${b.moonRashiHi} | Vaas:${b.vaas} | ${b.durationHours}h`);
}
check('Bhadra 2026-12 finds 7-9 real Vishti Karan intervals (~9-15h each)', () => {
  assert.ok(bhadra.length >= 7 && bhadra.length <= 10, `Unexpected Bhadra count: ${bhadra.length}`);
  for (const b of bhadra) {
    assert.ok(b.durationHours > 8 && b.durationHours < 16, `Unrealistic Bhadra duration: ${b.durationHours}h`);
    assertDualTime(b.start, 'bhadra.start');
    assertDualTime(b.end, 'bhadra.end');
  }
});

console.log('\n>> Worldwide Location Search (Hindi + English) & geo-tz');
for (const q of ['मुरैना', 'इंदौर', 'काशी', 'Morena', 'New York', 'London', 'Tokyo', 'Sydney']) {
  const res = searchLocations(q, 5);
  check(`Search "${q}" returns matching location`, () => {
    assert.ok(res.length >= 1, `No result for "${q}"`);
    console.log(`     "${q}" -> ${res[0].nameHi} (${res[0].nameEn}) [${res[0].lat}, ${res[0].lon}] ${res[0].tz}`);
  });
}
check('geo-tz resolves coordinates accurately worldwide', () => {
  assert.equal(resolveTimezone(26.50, 78.00), 'Asia/Kolkata');
  assert.equal(resolveTimezone(40.71, -74.01), 'America/New_York');
  assert.equal(resolveTimezone(51.51, -0.13), 'Europe/London');
  assert.equal(resolveTimezone(35.68, 139.65), 'Asia/Tokyo');
  assert.equal(resolveTimezone(-33.87, 151.21), 'Australia/Sydney');
});

console.log(`\n=== AUDIT SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
if (failed > 0) process.exit(1);
