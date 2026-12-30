# Jyotisham Drik Panchang Engine — Pure PHP 8.1+ (Hostinger Shared Hosting)

Zero-dummy-data, **Pure PHP 8.1+** Vedic Panchang (Drik Ganita) calculation engine & REST API — **no Node.js, no npm, no Composer native extensions required**.

- **Engine/API Base URL:** `https://jyotisham.dgmine.in/engine`
- **Primary Consumer:** `https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang`
- **Multi-Site CORS:** Enabled in `config.php` & `index.php` (`OPTIONS` preflight handled cleanly)

## Folder Structure
```text
php-engine/
├── .htaccess                  # Apache/LiteSpeed URL rewrite (/engine/* -> index.php)
├── config.php                 # CORS origins, cache TTL, Nominatim flag
├── index.php                  # Front controller & file-based JSON cache
├── test.php                   # CLI & browser verification script
├── cache/                     # Auto-populated JSON response cache
└── src/
    ├── Data/locations.json    # 161 Indian districts & major global cities (Hindi + English)
    └── Engine/
        ├── Constants.php      # Pure Vedic metadata tables
        ├── Astronomy.php      # Meeus solar/lunar/planetary ephemeris, Lahiri ayanamsha, Lagna, DualTime
        ├── Locations.php      # Hindi/English fuzzy search + cURL Nominatim fallback
        └── Panchang.php       # daily(), rahuWeek(), panchak(), bhadra()
```

## Hostinger PHP Shared Hosting Git Deployment
1. Push the contents of `php-engine/` to your GitHub repository.
2. In **Hostinger hPanel → Domains / Subdomains**, point `jyotisham.dgmine.in` to its folder (e.g., `public_html/jyotisham`).
3. In **Hostinger hPanel → Advanced → Git**:
   - Connect your GitHub repository and branch.
   - Set **Install directory** to `public_html/jyotisham/engine` (so URLs resolve at `https://jyotisham.dgmine.in/engine/*`).
4. Make sure PHP version is **8.1, 8.2, or 8.3** in **hPanel → PHP Configuration** (enable `mbstring` and `curl` — enabled by default on Hostinger).
5. Ensure `cache/` is writable (`chmod 755 cache`).
6. Verify live:
   - `https://jyotisham.dgmine.in/engine/health`
   - `https://jyotisham.dgmine.in/engine/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata`
   - `https://jyotisham.dgmine.in/engine/test.php` (remove `test.php` after verification if desired)

## API Endpoints
| Endpoint | Purpose |
| --- | --- |
| `GET /engine/health` | Status, engine name, ayanamsha method, PHP version, UTC & IST time |
| `GET /engine/locations/search?q=<query>&limit=25` | Devanagari & English worldwide search + optional Nominatim fallback |
| `GET /engine/daily?date=YYYY-MM-DD&lat=...&lon=...&tz=...` | Complete daily Panchang, Hora (24+24), Choghadiya (8+8), Do Ghati (30), Lagna, 9 Planets, Bal, Festivals, shareText |
| `GET /engine/rahu-week?date=YYYY-MM-DD&lat=...&lon=...&tz=...` | Sunday–Saturday Rahu Kaal, Yamaganda & Gulika (Dual Time) |
| `GET /engine/panchak?month=YYYY-MM&lat=...&lon=...&tz=...` | Monthly Moon `300°–360°` Panchak scan |
| `GET /engine/bhadra?month=YYYY-MM&lat=...&lon=...&tz=...` | Monthly Vishti Karan (भद्रा) + Bhadra Vaas scan |

## Calculation Standards
- **Ephemeris:** Meeus *Astronomical Algorithms* (2nd Ed.) — Ch. 25 Sun, Ch. 47 ELP2000-82 Moon (60 periodic terms), JPL/Standish planetary elements with Newton-Raphson Kepler solver & light-time/aberration correction
- **Ayanamsha:** Dynamic Lahiri Chitrapaksha (`23°51'25.532"` at J2000.0 + IAU precession + nutation `Δψ`)
- **Sunrise/Sunset:** Upper limb + atmospheric refraction (`-0.8333°`), DST-safe via PHP `DateTimeZone`
- **Dual Time:** Every timestamp returns both `standard` (`HH:MM:SS AM/PM` + ISO-8601 + `nextDay`) and `vedic` (`GG घटी PP पल VV विपल`)
