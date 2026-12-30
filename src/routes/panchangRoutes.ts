/**
 * Express Router for Vedic Panchang (Drik Ganita) REST API
 * Includes LRU in-memory caching, strict input validation, and clean JSON contracts.
 */

import { Router, type Request, type Response } from 'express';
import {
  calculatePanchang,
  scanBhadra,
  scanPanchak
} from '../engine/panchangEngine.js';
import {
  addDaysToDateStr,
  getLocalDateStr,
  getLocalMidnightUtc,
  getLocalWeekday,
  isValidTimezone
} from '../engine/astronomy.js';
import {
  WORLD_LOCATIONS,
  resolveTimezone,
  searchLocationsWithFallback
} from '../engine/locations.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class SimpleLruCache<T> {
  private map = new Map<string, CacheEntry<T>>();
  constructor(private maxEntries: number, private ttlMs: number) {}

  get(key: string): T | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    if (this.map.has(key)) this.map.delete(key);
    while (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  size(): number {
    return this.map.size;
  }
}

const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 6 * 60 * 60 * 1000); // 6 hours
const CACHE_MAX = Number(process.env.CACHE_MAX_ENTRIES || 1000);
const cache = new SimpleLruCache<any>(CACHE_MAX, CACHE_TTL_MS);

function parseCoords(req: Request): { lat: number; lon: number; tz: string; name?: string } | { error: string } {
  const latRaw = req.query.lat as string | undefined;
  const lonRaw = req.query.lon as string | undefined;
  const tzRaw = req.query.tz as string | undefined;
  const nameRaw = req.query.name as string | undefined;

  const lat = latRaw !== undefined ? parseFloat(latRaw) : 28.6139;
  const lon = lonRaw !== undefined ? parseFloat(lonRaw) : 77.2090;

  if (Number.isNaN(lat) || lat < -90 || lat > 90) {
    return { error: 'Invalid lat parameter (must be between -90 and 90)' };
  }
  if (Number.isNaN(lon) || lon < -180 || lon > 180) {
    return { error: 'Invalid lon parameter (must be between -180 and 180)' };
  }

  const tz = tzRaw && tzRaw.trim() ? tzRaw.trim() : resolveTimezone(lat, lon);
  if (!isValidTimezone(tz)) {
    return { error: `Invalid IANA timezone: ${tz}` };
  }

  const name = nameRaw ? nameRaw.trim().slice(0, 120) : undefined;
  return { lat, lon, tz, name };
}

function roundCoord(val: number): string {
  return val.toFixed(2);
}

export function createPanchangRouter(): Router {
  const router = Router();

  /**
   * GET /panchang/health
   */
  router.get('/health', (_req: Request, res: Response) => {
    const now = new Date();
    res.json({
      status: 'healthy',
      service: 'Jyotisham Drik Panchang Calculation Engine & REST API',
      version: '3.0.0',
      ephemeris: 'astronomy-engine (2.1.x VSOP87/ELP2000)',
      ayanamsha: 'Lahiri Chitrapaksha (IAE / SE_SIDM_LAHIRI, dynamic J2000 + precession + nutation)',
      nodeMethod: 'True Lunar Ascending Node (Meeus Ch. 47) + Mean Node reference',
      sunriseStandard: 'Upper limb + atmospheric refraction (-0.8333°)',
      locationsIndexed: WORLD_LOCATIONS.length,
      cacheEntries: cache.size(),
      utcTime: now.toISOString(),
      istTime: now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true })
    });
  });

  /**
   * GET /panchang/locations/search?q=<query>&limit=25
   */
  router.get('/locations/search', async (req: Request, res: Response) => {
    try {
      const q = ((req.query.q as string) || '').trim();
      const limitRaw = parseInt((req.query.limit as string) || '25', 10);
      const limit = Number.isNaN(limitRaw) ? 25 : Math.max(1, Math.min(100, limitRaw));
      const results = await searchLocationsWithFallback(q, limit);
      res.json({
        success: true,
        query: q,
        count: results.length,
        data: results
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Location search failed' });
    }
  });

  /**
   * GET /panchang/daily?date=YYYY-MM-DD&lat=...&lon=...&tz=...&name=...
   */
  router.get('/daily', (req: Request, res: Response) => {
    try {
      const parsed = parseCoords(req);
      if ('error' in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const dateRaw = (req.query.date as string | undefined)?.trim();
      const date = dateRaw || getLocalDateStr(new Date(), parsed.tz);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ success: false, error: 'Invalid date format (expected YYYY-MM-DD)' });
      }

      const key = `daily|${date}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}|${parsed.name || ''}`;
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
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Daily panchang calculation failed' });
    }
  });

  /**
   * GET /panchang/rahu-week?date=YYYY-MM-DD&lat=...&lon=...&tz=...
   * Returns Sunday–Saturday Rahu Kaal with BOTH Standard and Vedic times.
   */
  router.get('/rahu-week', (req: Request, res: Response) => {
    try {
      const parsed = parseCoords(req);
      if ('error' in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const dateRaw = (req.query.date as string | undefined)?.trim();
      const dateStr = dateRaw || getLocalDateStr(new Date(), parsed.tz);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return res.status(400).json({ success: false, error: 'Invalid date format (expected YYYY-MM-DD)' });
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
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Rahu week calculation failed' });
    }
  });

  /**
   * GET /panchang/panchak?month=YYYY-MM&lat=...&lon=...&tz=...
   */
  router.get('/panchak', (req: Request, res: Response) => {
    try {
      const parsed = parseCoords(req);
      if ('error' in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const monthRaw = (req.query.month as string | undefined)?.trim();
      const month = monthRaw || getLocalDateStr(new Date(), parsed.tz).slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ success: false, error: 'Invalid month format (expected YYYY-MM)' });
      }

      const key = `panchak|${month}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}`;
      const cached = cache.get(key);
      if (cached) {
        return res.json({ success: true, cached: true, month, timezone: parsed.tz, count: cached.length, data: cached });
      }

      const data = scanPanchak(month, { lat: parsed.lat, lon: parsed.lon, tz: parsed.tz });
      cache.set(key, data);
      return res.json({ success: true, cached: false, month, timezone: parsed.tz, count: data.length, data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Panchak scan failed' });
    }
  });

  /**
   * GET /panchang/bhadra?month=YYYY-MM&lat=...&lon=...&tz=...
   */
  router.get('/bhadra', (req: Request, res: Response) => {
    try {
      const parsed = parseCoords(req);
      if ('error' in parsed) {
        return res.status(400).json({ success: false, error: parsed.error });
      }
      const monthRaw = (req.query.month as string | undefined)?.trim();
      const month = monthRaw || getLocalDateStr(new Date(), parsed.tz).slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ success: false, error: 'Invalid month format (expected YYYY-MM)' });
      }

      const key = `bhadra|${month}|${roundCoord(parsed.lat)}|${roundCoord(parsed.lon)}|${parsed.tz}`;
      const cached = cache.get(key);
      if (cached) {
        return res.json({ success: true, cached: true, month, timezone: parsed.tz, count: cached.length, data: cached });
      }

      const data = scanBhadra(month, { lat: parsed.lat, lon: parsed.lon, tz: parsed.tz });
      cache.set(key, data);
      return res.json({ success: true, cached: false, month, timezone: parsed.tz, count: data.length, data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Bhadra scan failed' });
    }
  });

  return router;
}
