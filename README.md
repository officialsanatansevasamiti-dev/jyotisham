# Jyotisham Drik Panchang Calculation Engine & REST API

Production-ready, zero-dummy-data **Vedic Panchang (Drik Ganita)** calculation engine powered by `astronomy-engine` (VSOP87/ELP2000-grade ephemeris), dynamic **Lahiri Chitrapaksha Ayanamsha** (`IAE / SE_SIDM_LAHIRI`), **True Lunar Nodes (Meeus Ch. 47)**, and worldwide IANA timezone resolution (`geo-tz`).

- **Engine/API Base URL:** `https://engine.jyotisham.dgmine.in/panchang`
- **Primary Consumer:** `https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang`
- **Multi-Site Ready:** Configure `ALLOWED_ORIGINS` in `.env`

## Calculation Standards
- **Ephemeris:** `astronomy-engine` (light-time, aberration, nutation corrected, True Equinox of Date)
- **Ayanamsha:** Dynamic Lahiri Chitrapaksha (`23°51'25.532"` at J2000.0 + IAU 1976 Lieske precession + `dpsi` nutation)
- **Sunrise/Sunset:** Upper limb + atmospheric refraction (`-0.8333°`), exact local IANA timezone (DST-safe)
- **Dual Time System:** Every timestamp returns BOTH:
  - `standard` (`HH:MM:SS AM/PM` + local ISO-8601 with offset + `nextDay: true` flag + `label`)
  - `vedic` (`GG घटी PP पल VV विपल` + `vedicElapsed` elapsed since local sunrise)
- **Lunar Nodes (Rahu/Ketu):** True Ascending Node (Meeus Ch. 47), Mean Node included as `meanSiderealLongitude`

## REST API Endpoints
| Endpoint | Description |
| --- | --- |
| `GET /panchang/health` | Service status, ephemeris version, ayanamsha method, UTC & IST time |
| `GET /panchang/locations/search?q=<query>&limit=25` | Hindi (Devanagari) & English fuzzy search + Nominatim fallback |
| `GET /panchang/daily?date=YYYY-MM-DD&lat=...&lon=...&tz=...&name=...` | Complete daily Panchang, Hora (24+24), Choghadiya (8+8), Do Ghati (30), Lagna transitions, 9 Planets, Tarabala/Chandrabala, Festivals, ShareText |
| `GET /panchang/rahu-week?date=YYYY-MM-DD&lat=...&lon=...&tz=...` | Sunday–Saturday Rahu Kaal, Yamaganda & Gulika (Dual Time) |
| `GET /panchang/panchak?month=YYYY-MM&lat=...&lon=...&tz=...` | Full month scan for Moon `300°–360°` (Dhanishta 3rd pada to Revati end) |
| `GET /panchang/bhadra?month=YYYY-MM&lat=...&lon=...&tz=...` | Full month scan for every Vishti Karan (भद्रा) + Vaas (`स्वर्ग`/`पाताल`/`मृत्यु`) |

## Hostinger Git Deployment
1. Push this repository to GitHub.
2. In **Hostinger hPanel → Websites → Node.js App**:
   - Connect your GitHub repository & branch.
   - Set **Node.js version:** `20.x` or `22.x`.
   - Set **Build command:** `npm install && npm run build && npm run build:server`
   - Set **Start command:** `node server.js` (or `npm start` for TypeScript via `tsx`)
   - Configure `.env` variables from `.env.example` (especially `ALLOWED_ORIGINS` and `NODE_ENV=production`).
3. Map subdomain `engine.jyotisham.dgmine.in` to the Node.js application and enable SSL.

## Verification
```bash
npm test
```
Runs automated accuracy checks for:
- Morena, MP (`26.50, 78.00`, `Asia/Kolkata`) on `2026-12-30` & `2026-12-27`
- New York, USA (`40.71, -74.01`, `America/New_York`) on `2026-12-30`
- Monthly Panchak & Bhadra scans for `2026-12`
- Hindi & English Worldwide Location search + `geo-tz` resolution
- Complete Dual Time & 100% schema parity assertions
