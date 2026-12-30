# Jyotisham Vedic Astrology & Panchang Engine (Pure PHP 8.1+)

Commercial-grade, multi-tenant **Drik Ganita** REST API owned by **Deep Group (`dgmine.in`)**.  
Zero Node.js, zero npm, zero Composer native extensions, zero external paid astrology APIs — built specifically for **Hostinger PHP Shared Hosting** via Git deployment.

- **Production Base URL:** `https://jyotisham.dgmine.in`
- **Primary Consumers:**
  - `https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang`
  - Deep Group (`dgmine.in`) verticals (e.g., DG Astro)
  - External client apps & websites via multi-tenant API keys

## Architecture

```text
php-engine/
├── .htaccess                  # Apache routing, Authorization header forwarding, blocks /src, /cache, config.php
├── config.php                 # CORS origins, auth_mode, env-loaded API keys, cache & default coordinates
├── index.php                  # CORS-first front controller (clean URLs + ?route= fallback + GET/POST)
├── test.php                   # CLI & browser verification suite
├── cache/                     # Auto-populated lock-safe JSON file cache (.gitkeep tracked)
└── src/
    ├── Core/
    │   ├── Cache.php          # TTL-expiring file JSON cache
    │   └── Response.php       # Guaranteed CORS headers, OPTIONS preflight, multi-tenant API key guard
    ├── Data/
    │   └── locations.json     # 161 real Hindi/English global & Indian locations with IANA timezones
    └── Engine/
        ├── Astronomy.php      # Julian Day, ΔT, Meeus Ch. 25/47 (59-term ELP2000-82), planets, True/Mean Nodes, Lagna, Rise/Set
        ├── Constants.php      # Vedic reference tables (Rashis, Nakshatras, Tithis, Yogas, Karans, Hora, Choghadiya, Panchak)
        ├── Lagna.php          # Sidereal Ascendant transitions & 9-graha planetary positions
        ├── Locations.php      # Hindi/English fuzzy search + optional Nominatim cURL fallback + timezone resolver
        ├── Muhurat.php        # Abhijit, Rahu Kaal, Yamaganda, Gulika, Dusht, Do-Ghati (30), Hora (24+24), Choghadiya (8+8)
        ├── Panchang.php       # Daily orchestrator returning full structured JSON + Hindi shareText
        ├── Special.php        # Samvat/Maas/Ritu/Ayan, Tarabala, Chandrabala, Festivals, RahuWeek, Panchak, Bhadra
        └── TimeSystem.php     # DST-safe DateTimeZone helpers & dual standard + Vedic (Ghati/Pal/Vipal) formatter
```

## Endpoints

Every endpoint supports **clean URLs**, optional **`/engine/` prefix**, and **`index.php?route=...` fallback**, and responds to `GET`, `POST`, and `OPTIONS` (preflight):

| Route | Fallback | Description |
| --- | --- | --- |
| `GET /health` | `index.php?route=health` | Public health & runtime info (never requires API key) |
| `GET /daily?date=YYYY-MM-DD&lat=...&lon=...&tz=...` | `index.php?route=daily&...` | Complete sunrise-to-next-sunrise Panchang, Muhurat, Hora, Choghadiya, Lagna, Planets, Bal, Festivals, ShareText |
| `GET /rahu-week?date=YYYY-MM-DD&lat=...&lon=...&tz=...` | `index.php?route=rahu-week&...` | Sunday–Saturday Rahu Kaal, Yamaganda & Gulika schedule |
| `GET /panchak?month=YYYY-MM&lat=...&lon=...&tz=...` | `index.php?route=panchak&...` | Monthly Panchak intervals (Moon 300°–360°) with weekday classification |
| `GET /bhadra?month=YYYY-MM&lat=...&lon=...&tz=...` | `index.php?route=bhadra&...` | Monthly Vishti Karan (Bhadra) intervals with Swarga/Patala/Mrityu Vaas |
| `GET /locations/search?q=<query>&limit=25` | `index.php?route=locations/search&q=...` | Hindi/English fuzzy location search |

## Multi-Tenant API Keys & Hostinger Env Vars

Set these environment variables in Hostinger (hPanel → Advanced → PHP Configuration or `.htaccess` `SetEnv`):

| Variable | Purpose | Default |
| --- | --- | --- |
| `JYOTISHAM_AUTH_MODE` | `'public'` (open testing; keys still attributed) or `'strict'` (API key required except `/health`) | `'public'` |
| `KEY_SHRISANATANAM` | Secret key for `shrisanatanam.com` tenant | unset |
| `KEY_DG_ASTRO` | Secret key for `dgmine.in` / DG Astro tenant | unset |

Clients pass keys via any of:
- `X-API-Key: <key>` header
- `Authorization: Bearer <key>` header
- `?api_key=<key>` query parameter

## Hostinger Deployment Checklist

1. Point `jyotisham.dgmine.in` document root to the deployed `php-engine/` folder (PHP 8.1+ recommended).
2. Confirm `cache/` is writable by PHP (`0755`).
3. Run the verification suite via SSH or browser:
   ```bash
   php test.php
   ```
   (Or visit `https://jyotisham.dgmine.in/test.php` and remove/restrict it afterward if desired.)
4. Smoke-test CORS & clean routing:
   ```bash
   curl -i -H "Origin: https://shrisanatanam.com" "https://jyotisham.dgmine.in/health"
   curl -i "https://jyotisham.dgmine.in/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata"
   curl -i "https://jyotisham.dgmine.in/index.php?route=daily&date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata"
   ```
5. When switching to multi-tenant commercial enforcement, set `JYOTISHAM_AUTH_MODE=strict` along with tenant keys in Hostinger.
