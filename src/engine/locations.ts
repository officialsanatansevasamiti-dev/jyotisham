/**
 * Worldwide Locations & IANA Timezone Engine for Vedic Panchang
 * Supports Hindi (Devanagari) & English fuzzy search + geo-tz resolution
 * + optional OpenStreetMap Nominatim fallback hook for unlisted towns.
 */

import { find } from 'geo-tz';
import { WORLD_LOCATIONS, type LocationItem } from '../data/locationsData.js';

export type { LocationItem };
export { WORLD_LOCATIONS };

function normalizeQuery(q: string): string {
  return q
    .toLowerCase()
    .trim()
    .normalize('NFKC')
    .replace(/\s+/g, ' ');
}

function scoreMatch(item: LocationItem, q: string): number {
  const en = item.nameEn.toLowerCase();
  const hi = item.nameHi.toLowerCase();
  const aliases = (item.aliases || []).map(a => a.toLowerCase());

  if (en === q || hi === q || aliases.includes(q)) return 100;
  if (en.startsWith(q) || hi.startsWith(q) || aliases.some(a => a.startsWith(q))) return 85;
  if (en.includes(q) || hi.includes(q) || aliases.some(a => a.includes(q))) return 70;
  if (item.stateEn.toLowerCase().includes(q) || item.stateHi.toLowerCase().includes(q)) return 40;
  if (item.countryEn.toLowerCase().includes(q) || item.countryHi.toLowerCase().includes(q)) return 25;
  return 0;
}

export function searchLocations(query: string, limit = 25): LocationItem[] {
  const safeLimit = Math.max(1, Math.min(100, limit));
  if (!query || query.trim() === '') {
    return WORLD_LOCATIONS.slice(0, safeLimit);
  }
  const q = normalizeQuery(query);
  const scored = WORLD_LOCATIONS
    .map(item => ({ item, score: scoreMatch(item, q) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || a.item.nameEn.localeCompare(b.item.nameEn));

  return scored.slice(0, safeLimit).map(x => x.item);
}

/**
 * Optional OpenStreetMap Nominatim geocoding fallback for towns/villages not in local index.
 * Disabled gracefully if offline or NOMINATIM_ENABLED=false.
 */
export async function searchLocationsWithFallback(query: string, limit = 25): Promise<LocationItem[]> {
  const local = searchLocations(query, limit);
  if (local.length >= Math.min(3, limit) || !query.trim() || process.env.NOMINATIM_ENABLED === 'false') {
    return local;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=${Math.min(10, limit)}&q=${encodeURIComponent(query.trim())}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'JyotishamDrikPanchangEngine/3.0 (https://jyotisham.dgmine.in/engine)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!resp.ok) return local;
    const rows = (await resp.json()) as any[];
    const seenIds = new Set(local.map(l => l.id));
    const extras: LocationItem[] = [];
    for (const r of rows) {
      const lat = parseFloat(r.lat);
      const lon = parseFloat(r.lon);
      if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
      const addr = r.address || {};
      const nameEn = addr.city || addr.town || addr.village || addr.county || r.name || r.display_name?.split(',')[0] || query;
      const id = `osm_${r.place_id}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const tz = resolveTimezone(lat, lon);
      extras.push({
        id,
        nameHi: nameEn,
        nameEn,
        stateHi: addr.state || '',
        stateEn: addr.state || '',
        countryHi: addr.country || '',
        countryEn: addr.country || '',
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

/**
 * Exact IANA timezone resolution for ANY (lat, lon) on Earth via geo-tz.
 * Falls back to longitude-based Etc/GMT offset only if coordinates lie in open ocean.
 */
export function resolveTimezone(lat: number, lon: number): string {
  try {
    const zones = find(lat, lon);
    if (zones && zones.length > 0) {
      return zones[0];
    }
  } catch {
    // Open ocean or invalid polygon
  }
  const offsetHours = Math.round(lon / 15);
  if (offsetHours === 0) return 'UTC';
  // Etc/GMT sign convention is inverted (Etc/GMT-5 = UTC+5)
  const sign = offsetHours > 0 ? '-' : '+';
  return `Etc/GMT${sign}${Math.abs(offsetHours)}`;
}
