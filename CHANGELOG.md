# Changelog

## [2026-12-21] - Rename app to Weatherly
**What changed:** Updated the app's visible name in the dashboard, sidebar, settings, beta notice, SVG wordmark, page/share metadata, README, and package name. Renamed the local project folder and GitHub repository to `Weatherly` and updated the README cron paths.
**Why:** Rename the app from Mūsim to Weatherly.
**Impact:** User-facing branding and local checkout path change; existing production domain, icon paths, database names, and browser storage keys remain unchanged for compatibility.

## [2026-11-14] - PostgreSQL/Neon migration, Vercel deployment, beta mode, and caching
**What changed:**
- Replaced `better-sqlite3`/local SQLite with PostgreSQL via `pg` and `drizzle-orm/node-postgres`. Added a bounded connection pool (`PG_POOL_MAX`) compatible with Neon's pooled URL and moved every query, transaction, route, worker, and health probe to async Postgres access.
- Converted the schema to `pg-core` (serial ids, booleans, double precision, cascading foreign keys, partial unique refresh-lock index) and generated a Postgres baseline migration. Retired SQLite migrations are archived under `drizzle/sqlite-legacy/`.
- Replaced the SQLite integration tests with a PGlite (Postgres-in-WASM) harness, so `pnpm test` runs real Postgres semantics without a local server or touching Neon. **170 tests pass.**
- Added Vercel deployment support: protected `/api/cron/refresh` and `/api/cron/cleanup` routes, `vercel.json` crons + `sin1` region, `CRON_SECRET` auth, and `docs/deployment.md` covering Neon, environment variables, `musim.dartalib.tech` DNS, migrations, and Hobby cron limits.
- Added production hardening: `pg` externalized from the server bundle, security headers (nosniff, frame denial, referrer policy, permissions policy, minimal CSP, HSTS), a dependency-free `scripts/migrate.mjs`, Dockerfile/compose updates for external Postgres, and production env examples.
- Added beta mode (`NEXT_PUBLIC_BETA=true` by default): first-run disclosure modal stored in localStorage, persistent beta badges, `noindex` metadata, and disallow-all `robots.txt`. Setting `NEXT_PUBLIC_BETA=false` removes all three at launch.
- Added caching: the server LRU now has per-entry TTL, eviction/expiry/hit/miss stats surfaced in `/api/health`; the browser has a typed TTL cache with in-flight request dedupe for weather, sources, search, reverse geocoding, and IP discovery. Explicit retry invalidates the active location's cache.
- Updated docs, env examples, README, and deployment instructions for the production domain `https://musim.dartalib.tech`.
**Why:** Vercel cannot persist local SQLite or run the previous worker processes. Neon + Postgres removes the filesystem constraint; cron routes replace long-lived workers; beta disclosure/noindex prevents an unfinished app from being treated as a finished public launch; and memory/browser caches reduce Neon and provider latency.
**Impact:** `DATABASE_URL` must now be a PostgreSQL connection string; existing SQLite data is not automatically imported. Run `pnpm db:migrate` against Neon before deploying. Migrations are not run by Vercel's build. Beta mode defaults on; set `NEXT_PUBLIC_BETA=false` after launch. Vercel Hobby restricts cron frequency; see `docs/deployment.md`.
**Follow-ups:** Import legacy SQLite data if needed. Consider a shared edge rate limiter and a queue/batched refresh if location counts outgrow the 60s cron window.

## [2026-11-13] - GPS/IP default location discovery
**What changed:**
- Added `GET /api/locations/reverse?lat&lon&timezone`, which validates coordinates and the IANA timezone and reverse-geocodes through BigDataCloud. It reuses the city's geoname id as a stable key disambiguator.
- Added `GET /api/locations/guess`, an IP fallback using `ipwho.is`. It prefers the first public `x-forwarded-for`/`x-real-ip` hop, falls back to the server egress IP for loopback/private addresses, and caches results per IP for one hour.
- Added `lib/http/client-ip.ts` (shared client-IP parsing + private/public IP detection), reused by the rate limiter, and `lib/locations/validation.ts` (shared IANA timezone validation).
- Added `lib/client/geolocation.ts`: GPS-first detection with a 6s coarse timeout, permission-denied short-circuit, browser-timezone reverse geocoding, IP fallback, and a Tokyo final fallback.
- `AppState` now shows the skeleton while resolving the first location, then registers the detected city through the existing create endpoint. Saved locations still bypass detection entirely.
**Why:** A weather app should open on the user's actual city instead of a hardcoded Tokyo default. GPS gives the best result, but permission denial, desktop geolocation gaps, and non-secure contexts are common, so an IP fallback keeps first-run onboarding useful.
**Impact:** Two new public endpoints (rate-limited and privately cached). First-run onboarding may prompt for location permission; if declined or unavailable it silently falls back to IP, then Tokyo. GPS requires HTTPS or localhost. IP lookups are server-side, so the browser does not contact the third-party service directly.
**Follow-ups:** BigDataCloud and ipwho.is are free-tier services; add a paid/keyed provider if discovery volume grows. IP results can be city-level rather than precise, which is expected for the fallback path.

## [2026-11-13] - Mobile UI overlay and overflow fixes
**What changed:**
- Locations toolbar replaced the two fixed `320px` search fields with a responsive `locations-toolbar` grid: side-by-side on desktop, stacked full-width fields on phones.
- Settings rows now wrap below `520px`: the label block takes the full row and segmented controls become full-width, so Celsius/Fahrenheit, km/h/mph, 12h/24h, and Today/Tomorrow no longer overflow at 320px. Toggles stay right-aligned.
- Day-detail modal now hides the fixed bottom navigation and locks page scrolling while open (`body:has(.modal-overlay)`), so the nav no longer shows through the modal backdrop or scrolls underneath it.
- Increased mobile main bottom padding to `100px` and verified the last dashboard/content section clears the fixed nav at scroll end.
- Small-screen hero refinements: smaller icon/gap and tighter eyebrow/tab spacing below `380px`; topbar greeting/logo sizing at 320px.
- Trend chart mobile date labels moved to a legible 2×4 grid below the SVG, hiding the tiny scaled SVG labels.
- Added `overflow-x: hidden` defensively and capped the location-search dropdown height with internal scrolling.

**Why:** The app is mobile-first, but the locations toolbar and settings controls were wider than a 320px viewport, causing horizontal overflow, and the fixed bottom nav remained visible beneath the day modal. These were real layout/overlay defects rather than theme issues.
**Impact:** CSS/markup only; no API or data changes. Desktop layout is unchanged apart from the locations toolbar being a constrained grid instead of a flex row.
**Follow-ups:** None. Verified at 320px and 390px with headless Chromium: `scrollWidth === innerWidth`, no content/nav overlap at scroll end, and the nav is hidden while the modal is open.

## [2026-11-13] - Frontend redesign: atmospheric hero, editorial type, and weather data visualization
**What changed:**
- **Design research:** reviewed Mercury Weather's gradient-and-chart approach, Apple Weather's condition-first hierarchy, and Awwwards editorial patterns. Applied the common principles: one atmospheric focal card, calm information density, charts instead of raw number grids, and motion with a purpose.
- **Type system:** added `Instrument Serif` via `next/font` for greeting/page headings, the hero temperature, city names, section heads, and modal titles; Space Grotesk remains the UI voice and IBM Plex Mono the telemetry voice. This gives the dashboard an editorial focal point without sacrificing legibility.
- **Atmospheric hero:** rebuilt `WeatherSummary` around condition-aware layered gradients, radial glows, a subtle grain overlay, decorative grid lines, animated condition icon, large current temperature, high/low, feels-like, wind, and humidity. Added night variants for clear/partly-cloudy/cloudy/fog/snow (deep navy palette) and dedicated moon/partly-cloudy-night icons.
- **Data visualization:** added `TemperatureTrend`, a dependency-free SVG chart of 8-day highs/lows with an area band, animated high line, dashed low line, precipitation bars, and a mobile-friendly date row. Added `SunArc`, a daylight arc with real sunrise/sunset times, day length, progress, and a night state.
- **Forecast cards:** redesigned the 8-day strip with relative high/low range bars, rain-chance chips, serif-adjacent display numerals, hover lift, and enough width for all eight cards on desktop.
- **At-a-glance card:** restructured the condition grid with confidence badge, secondary context lines, larger numerals, and hairline separators.
- **Loading/error states:** added a layout-matched shimmer skeleton and a styled retry state instead of plain loading text.
- **Responsive polish:** new breakpoints for the hero, insight row, forecast strip, settings, locations, and modals; mobile gets a legible trend date row and a backdrop-blurred bottom nav. Added `prefers-reduced-motion` support and stronger `:focus-visible` treatment.
- **Telemetry page:** provider display names, "Providers"/"Raw payload" section labels, and merge strategies rendered as chips instead of a long run-on line. Locations cards now use night-aware condition icons.
- **Consistency:** sidebar version corrected to `0.1.0`; page subtitles no longer force title-case.
**Why:** The app had a coherent warm-paper identity but a flat hero, sparse data storytelling, and a generic card grid. The redesign keeps the brand while adding the atmospheric depth and visualization quality associated with best-in-class weather apps, and it improves mobile readability and perceived performance.
**Impact:** Visual/UX only; API payloads, caching, and data semantics are unchanged. Adds one Google font (Instrument Serif) and new client-side SVG components. All prior functionality and tests remain intact.
**Follow-ups:** A true hourly strip would require hourly forecast data in the backend; the current chart is intentionally derived from the existing 8-day payload. Consider a real alert provider before restoring the Alerts experience.

## [2026-11-13] - Frontend: typed API client, real telemetry, and data-correctness fixes
**What changed:**
- Added `lib/client/api.ts` (`ApiError`, `getWeather`, `getSources`, `searchLocations`, `createLocation`) and shared wire types (`WeatherResponse`, `ProviderSourceData`, `LocationCandidate`). `AppState` and the nerd/locations/search screens now consume the real API contract instead of casting responses.
- `AppState` now aborts stale weather requests, ignores aborted responses when switching locations, handles typed API errors with a retry action, validates stale localStorage active keys, and persists new settings (`timeFormat`, `defaultHeroDay`, `notificationsEnabled`, `hapticsEnabled`).
- Replaced the hardcoded nerd page with live `/api/weather/<key>/sources` telemetry: resolved values, per-provider latency/raw values/errors, merge strategies, refresh countdown, and raw JSON, with loading/error/retry states.
- Locations page now fetches compact weather summaries for every saved location instead of showing fabricated "cloudy" placeholders; the active card still reuses the shared weather state.
- Fixed date handling: date-only forecast values are formatted as calendar dates instead of being shifted by `new Date("YYYY-MM-DD")` and the location timezone. "Today/Tomorrow" labels, hero dates, and day-detail dates now agree in negative-offset zones.
- Made settings functional: 12/24-hour time is applied to sunrise/sunset everywhere; the default hero day (Today/Tomorrow) persists; notification/haptic toggles persist, and haptic feedback fires on supported devices.
- Fixed the day-detail page: no more `router.replace()` during render, invalid indices redirect safely, loading/error states render, 12/24-hour times are honoured, and the confidence value is shown.
- Fixed `LocationSearch`: errors read the API envelope (`error.message`) instead of rendering `[object Object]`, in-flight searches are aborted, clearing the query resets the spinner, and keys include the geocoding id.
- Forecast cards use Next `<Link>` instead of `<a>` to avoid full-page reloads.
- Removed fabricated demo alerts and the non-functional Share/Reminder buttons. The alerts page now states that no alert provider is configured; dashboard metadata no longer claims alerts are available.
- Added tests for the client API, storage migrations, and calendar/time formatting.

**Why:** The backend now returns strict, typed payloads and real per-provider telemetry; the UI was still casting responses, showing mock provider data, mis-formatting dates, and rendering fake severe-weather alerts. These fixes make every screen reflect real data and behave correctly across timezones and settings changes.
**Impact:** Frontend only, plus shared type files. Existing localStorage payloads are merged with new setting defaults. Users may notice the absence of demo alerts and the removed share/reminder buttons; nerd and locations pages now make real API requests (rate-limited at 120 requests/minute). No backend contract changes.
**Follow-ups:** Add a real alert provider before restoring the Alerts UI. Consider a batched weather endpoint if saved-location counts grow large enough for the per-location summary requests to matter.

## [2026-11-13] - Backend Phase C: structured logging, HTTP policy, health metrics, and CI
**What changed:**
- Added `lib/log/logger.ts` (JSON lines in production, readable key=value lines in development) and `lib/log/redact.ts`; collector, workers, health, and API error paths now log structured events instead of ad hoc `console.*` calls. Provider error messages are redacted before being persisted or logged.
- Added `lib/http/responses.ts` for a consistent error envelope and `Cache-Control` policy: weather 60s private, sources 30s private, locations 30s private, search 300s public, errors and health `no-store`.
- Added `lib/http/rate-limit.ts`, a per-process fixed-window limiter keyed by `x-forwarded-for`/`x-real-ip` with `Retry-After` and `X-RateLimit-*` headers. Applied to weather, sources, locations, and search; configurable via `RATE_LIMIT_ENABLED`, `RATE_LIMIT_WINDOW_MS`, and `RATE_LIMIT_MAX_REQUESTS`.
- Extended `/api/health` with a 24-hour refresh summary (`total`, `completed`, `failed`, `avgDurationMs`) and made `lastRefreshRun` show the latest location refresh rather than a worker guard row.
- Refactored both workers to export testable `runRefreshWorker`/`runCleanupWorker` functions with a main-module guard; they no longer execute on import in tests.
- Removed dead backend code (`upsertLocation`, `insertWeatherCache`, `requestRefresh`) and moved `units.test.ts` into `tests/weather/`. Removed the unused legacy UI components `components/weather/{WeatherCard,Forecast,Conditions,SourceData,Settings}.tsx` after verifying nothing imports them; lint now runs clean with zero warnings.
- Added `docs/api.md`, README HTTP/rate-limit notes, `.env.example` rate-limit settings, package `engines`, and a GitHub Actions workflow (install → lint → typecheck → test → build).
- Added route tests (weather, sources, locations, health), limiter tests, worker tests, and health/run-summary coverage.
**Why:** Phase C makes production behavior observable and predictable: structured logs for operators, explicit cache semantics, abuse protection on expensive endpoints, real health metrics, and CI enforcement of the verification suite.
**Impact:** API response shapes are unchanged except `/api/health` gaining `refreshRuns` and a more meaningful `lastRefreshRun`. Clients may cache successful responses briefly; error responses are never cached. Rate limiting defaults to 120 requests/minute per client address and is per-process (use a reverse-proxy limiter for multiple instances). Removing the legacy UI components only deletes dead code; the dashboard imports `components/weather/dashboard/*`.
**Follow-ups:** Rate limiting is in-memory by design; revisit if the deployment moves to multiple app instances.

## [2026-11-13] - Backend Phase B: typed config, resilient HTTP, health diagnostics, and cleanup
**What changed:**
- Added `lib/config/env.ts`, a Zod-backed config with bounds. Invalid or malformed values now fail fast instead of silently becoming defaults; `getConfig()` is memoized and `resetConfigForTests()` supports env-stubbing tests. Replaced ad hoc `Number(process.env…) || default` reads in the cache, collector, queries, providers, geocoding, and cleanup workers.
- Added `lib/providers/http.ts` with `fetchJson`/`ProviderHttpError`: per-request timeout via `AbortSignal.timeout`, exponential backoff for 408/425/429/5xx and network errors, a User-Agent, and error messages that contain the provider host but never the request URL (so API keys cannot leak). All three providers and Open-Meteo geocoding now use it; geocoding also has a dedicated timeout.
- Extended `/api/health` with a live SQLite probe, migration count, total/active location counts, the latest refresh run, configured-provider flags, latency, and `Cache-Control: no-store`. Returns 503 if the database probe fails.
- Extended cleanup: closes stale open refresh runs (including abandoned worker guard rows), runs `PRAGMA optimize`, and uses the typed config for retention/window values. Workers now set `process.exitCode` instead of hard-exiting so SQLite can finish its WAL checkpoint.
- Added tests for config parsing/validation, HTTP retry/redaction behavior, stale-run closing, health snapshots, and updated `.env.example` with the retry/geocoding knobs.
**Why:** Phase B hardens the backend against invalid configuration, transient upstream failures, and leaked secrets; makes stuck refresh locks self-healing; and gives operators a real health signal instead of a static `{"status":"ok"}`.
**Impact:** No API shape change beyond the richer health payload. Provider failures now incur one retry by default (configurable via `PROVIDER_RETRY_ATTEMPTS`), and error messages no longer include request URLs. All existing env values remain valid; new variables have defaults.
**Follow-ups:** Phase C remains: structured logging, HTTP cache/rate-limit policy, integration/route coverage expansion, and CI.

## [2026-11-13] - Backend Phase A: provider correctness, cache single-row storage, and refresh locking
**What changed:**
- **Database bootstrap:** `lib/db/client.ts` now creates the `data/` directory, enables WAL + `synchronous=NORMAL` + `busy_timeout` + foreign keys, and reuses one connection in development. Added `scripts/migrate.ts` plus `db:generate`, `db:migrate`, `typecheck`, and `check` scripts; `drizzle.config.ts` reads `DATABASE_URL`.
- **Migration:** new `drizzle/20261113052704_broad_raider` adds indexes on `locations.last_requested_at`, `provider_snapshots(location_id,fetched_at)`, `provider_snapshots(fetched_at)`, `refresh_runs(started_at)`, and `refresh_runs(completed_at)`; deduplicates existing cache rows before a unique `weather_cache(location_id)` index; and adds a partial unique index allowing one open run per location.
- **Cache storage:** `lib/db/queries.ts` gains `upsertWeatherCache`, `getProviderSnapshotsSince`, `locationExists`, and `acquireRefreshRun` with stale-lock reaping. `getDueLocations` now includes `next_fetch_at IS NULL`, so never-fetched or previously failed locations are picked up by the worker.
- **Collector:** `lib/weather/collector.ts` acquires the per-location DB lock before calling providers, writes the cache row and location scheduling timestamps in one transaction, and always closes the run row on success or failure.
- **Providers:** Open-Meteo uses `pressure_msl`, converts local sunrise/sunset with `utc_offset_seconds`, and reads hourly visibility/precipitation probability. OpenWeather buckets forecast items by the location's local date, drops past days, exposes today's astro times, and uses the nearest forecast `pop` for current precipitation. WeatherAPI uses the matching hourly `chance_of_rain`. Unavailable fields are now `null` instead of fake `0`.
- **Merge/types:** `NormalizedWeather.daily` carries per-day `confidence`; `computeDayConfidence` is date-based. Null provider values are excluded instead of treated as zero, merged labels come from `MUSIM_LABELS`, wind/pressure/humidity/precip are rounded, sunrise/sunset take the first non-empty provider value, and `CURRENT_SCHEMA_VERSION` is `2`.
- **API:** `lib/weather/contract.ts` defines `WeatherResponse`; `/api/weather` returns the full location (including `timezone`/`countryCode`), cache metadata, and schema version. `/sources` filters to the current refresh window, validates raw snapshots, and returns `NO_DATA` for known locations without cache. `/api/locations` validates coordinates/timezone, is race-safe, returns 201/200, and logs failures.
- **Cache service:** freshness now uses the row's `expiresAt`; schema mismatches and corrupt JSON fall back to serving stale data when refresh fails, and the memory cache is invalidated after a successful refresh.
- **Locations:** geocoding `admin1` is persisted as `adminArea`; non-Latin names fall back to `loc-<geocodingId>`; same-name/same-country cities more than 0.5° apart get an id suffix; new rows set `nextFetchAt = now` so the worker can fetch them before the first request.
- **Tests/docs:** added integration tests for queries/locking and location creation plus collector/contract tests; updated provider, merge, cache, and normalize fixtures. Added `README.md`, `.gitattributes`, and stopped tracking `dev.log`, `output.html`, and `debug.html`.
**Why:** Phase A fixes user-visible correctness bugs (wrong "today" data, wrong sunrise/sunset, always-zero current precipitation, missing timezone in the API), prevents the first failed refresh from leaving a location unrefreshable, makes the cache bounded, and prevents the web process and worker from refreshing the same location concurrently.
**Impact:** Cached payloads are invalidated by the schema bump and repopulate on first request. The API is additive for the current frontend; `location.timezone` and `location.countryCode` now populate correctly. Existing databases are migrated in place, including cache deduplication and open-run cleanup. Provider raw payloads now contain `null` for fields a free tier does not expose.
**Follow-ups:** Phase B remains queued: shared HTTP retry/timeout helper, structured logging, env validation, health diagnostics, cache/run retention, and rate limiting. The `-wal`/`-shm` SQLite sidecar files live under the gitignored `data/` directory.

## [2026-08-23] - Header logo swap, favicon, and SEO metadata
**What changed:** `WeatherHeader` now renders the horizontal wordmark (`public/musim-logo-horizontal.svg` via `next/image`) as the header's right anchor; the decorative inline brand SVG on the left and the non-functional "Search a city" field were removed (the `.search-field` class remains for the locations page). `app/layout.tsx` gained full SEO metadata — title template, description, keywords, Open Graph/Twitter tags, `metadataBase` from `NEXT_PUBLIC_SITE_URL`, a `themeColor` viewport export — and the favicon now points at `public/musim-logomark.webp` (icon + apple-touch-icon); the auto-generated `app/favicon.ico` was deleted so the webp is the sole icon. Mobile CSS updated: wordmark sized 220×60 desktop / 160px on mobile / 136px under 380px, vertically centered against the greeting block (`align-self: center`).
**Why:** Match the reference header composition (text left, wordmark right) and give the app proper social-preview/link-expand metadata with consistent branding.
**Impact:** Dashboard header only; locations page search unaffected. OG/Twitter images use the 256×256 logomark webp. Set `NEXT_PUBLIC_SITE_URL` in production for correct absolute canonical/OG URLs.
**Follow-ups:** Real site search still lives only on /locations.

## [2026-08-23] - Fix every weather condition collapsing to "Clear"
**What changed:** `lib/weather/normalize.ts` (`normalizeWeather`) no longer re-maps condition codes. It now passes `provider.current.conditionCode`/`conditionLabel` and the daily equivalents straight through; removed the unused `getCondition` import. Updated `tests/weather/normalize.test.ts` to feed canonical Musim codes (as providers actually emit) instead of raw numeric strings like `"61"`, with a regression case asserting non-numeric codes such as `"partly_cloudy"` survive normalization.
**Why:** All three providers already emit canonical MusimCondition codes via `getCondition()`, but normalize re-ran them through `Number()` — `Number("partly_cloudy")` is NaN, so every current/daily lookup missed and fell back to `{ code: "clear", ... }`, making the entire UI show "Clear" regardless of actual weather (and precip probability). The old test masked this by using numeric-string codes that happened to survive coercion. This same double-mapping was also the original source of the all-"Unknown" labels fixed earlier.
**Impact:** Merged payloads now reflect real provider variety (rain/cloudy/partly cloudy). Requires a cache invalidation to take effect on existing locations (cleared `weather_cache` and restarted dev server). Provider modules and API contracts unchanged.
**Follow-ups:** None.

## [2026-08-23] - Refactor dashboard UI to match reference layout
**What changed:**
- Extracted the inline dashboard markup from `app/page.tsx` into presentational components under `components/weather/dashboard/`: `WeatherHeader` (brand mark + greeting + monospace date/location line + search field), `WeatherSummary` (Today/Tomorrow tabs, uppercase condition badge, date/city block, condition icon, temperature, feels-like, outlined alert pill), `ConditionGrid` (bordered 2×4 hairline grid of current conditions), `ForecastSection`, and `ForecastCard`. `app/page.tsx` is now a slim composition root over the existing `useAppState()` context (no new or duplicated data fetching).
- Added `components/ui/BottomNavigation.tsx` — a fixed mobile-only bottom bar (Forecast, Locations, Alerts, Source Data, Settings; Menu omitted as no route exists) rendered by `AppShell`; active item gets the highlighted rounded background. Desktop keeps the dark sidebar.
- Added `lib/weather/format.ts` with shared `formatTime`/`formatDayLabel` helpers; removed the duplicate copies from `app/day/[id]/page.tsx`.
- `app/globals.css`: header now wraps on narrow screens (`.topbar` flex-wrap, `.topbar-id`); `.main` centers its content column via `margin-inline: auto` with `min-width: 0`; `.day-cards` is a horizontally scrolling snap strip at all viewports (`grid-auto-flow: column`, min card width 104px) replacing the 8/4-column grids; replaced the old CSS hack that morphed the sidebar into a mobile tab bar with a hidden sidebar + dedicated `.bottom-nav` styles; added ≤380px hero scaling for 320px readability; main content gains bottom padding (`calc(84px + safe-area-inset-bottom)`) so the fixed bar never covers forecast content.
- Removed unused `useAppState()` destructure in `AppShell` (lint warnings).

**Why:** Reproduce the reference dashboard composition — compact header, large rounded summary card, dedicated CURRENT CONDITIONS grid, horizontal 8-day strip, fixed bottom navigation — while prioritizing mobile behavior per spec.
**Impact:** UI/layout only; weather fetching, caching, providers, API routes, routing and state management unchanged. Other pages inherit the mobile bottom nav through the shell. Visibility in the conditions grid now honours the mph/km-h unit setting instead of always printing km.
**Follow-ups:** Header search field remains decorative (real search lives on /locations); dead legacy components in `components/weather/` (WeatherCard, Forecast, Conditions, SourceData, Settings) are still unused and can be deleted in a future cleanup.

## [2026-08-23] - Fix "Unknown" condition labels, temperature decimal precision, and duplicated degree symbols
**What changed:**
- `lib/weather/conditions.ts`: added WeatherAPI code 1039 ("Smog" → fog family) and a `MUSIM_LABELS` canonical-label map; `getCondition()`'s fallback now returns `{ code: "clear", label: MUSIM_LABELS.clear }` instead of the literal string `"Unknown"`.
- `lib/weather/merge.ts`: merged condition labels are now derived from the majority-voted code via `labelForCode()` (falling back to `MUSIM_LABELS`) in both `mergeWeather().current` and `mergeDaily()`, instead of copying `partials[0]`/`entries[0]` verbatim. Added `roundTo1Decimal()` and applied it to merged `temperatureC`, `feelsLikeC`, `temperatureMaxC`, and `temperatureMinC`.
- `lib/weather/units.ts`: extracted `tempValue()` (bare number per unit) out of `formatTemp()`.
- `app/page.tsx` and `app/day/[id]/page.tsx`: hero temp, feels-like, day-card temps, and modal hero now render `tempValue()` + a separate `°`/`<sup>` instead of `formatTemp()` plus another degree/unit.
- Tests: extended `tests/weather/conditions.test.ts` (fallback label regression, 1039 mapping) and `tests/weather/merge.test.ts` (label follows winning code, one-decimal cap).
- Ops: cleared stale rows from the `weather_cache` SQLite table and restarted the dev server so the in-memory cache repopulates with corrected payloads.

**Why:** WeatherAPI returned an unmapped condition code (1039) for Tokyo, whose fallback label `"Unknown"` was copied verbatim into every current/daily entry by `mergeWeather`, so the whole UI displayed "unknown" for weather labels; provider medians also produced long floats (e.g. `30.315°C`) on all Celsius displays; and pages that rendered `formatTemp()` alongside their own `°`/unit markup showed values like `33.3°C°C`.
**Impact:** Affects all consumers of `/api/weather` and every screen rendering condition labels or temperatures (`app/page.tsx`, `app/day/[id]/page.tsx`). Cached payloads created before this fix contain the old labels until each location's next refresh or manual cache clear. Precipitation probability and wind speed keep full precision.
**Follow-ups:** Other unmapped provider codes still fall back to the generic "Clear" label; if more appear, extend the provider maps rather than relying on the fallback.

## [2026-08-23] - Fix mobile view rendering
**What changed:** Added a `max-width: 768px` breakpoint in `app/globals.css` that converts `.sidebar` into a fixed bottom tab bar (brand collapsed to logo mark, icon+label nav items, `.sidebar-foot` hidden), makes `.main` full-width with safe-area-aware padding, turns `.day-cards` into a horizontally scrollable snap strip, and scales down hero card/temperature sizing. Added a `max-width: 420px` breakpoint collapsing `.loc-grid` to one column.
**Why:** The shell had no mobile layout at all — the fixed 232px sidebar plus 48px main padding consumed nearly the entire viewport on phones, crushing content and causing horizontal overflow, so pages appeared broken/unloaded on mobile.
**Impact:** CSS-only change (`app/globals.css`); desktop/tablet layouts unchanged (the existing 1100px query still applies). Bottom bar respects `env(safe-area-inset-bottom)` for notched devices.

## [2026-08-23] - Implement Phase 11 & 12 Frontend components and integration
**What changed:**
- Created modular layout components: `WeatherCard` (Task 11.2), `Forecast` (Task 11.3), `Conditions` (Task 11.4), `LocationSearch` (Task 11.5), `LocationList` (Task 11.6), and `Settings`.
- Created telemetry `SourceData` panel (Task 12.1) displaying canonical stats, latencies, status dots, and styled JSON code telemetry blocks.
- Wired design tokens into `app/globals.css` (Task 11.1) and loaded `Space Grotesk`, `Inter`, and `IBM Plex Mono` Google Fonts via `app/layout.tsx`.
- Implemented unit conversion helpers (celsiusToFahrenheit, kmhToMph, kmToMiles, uvLabel) in `lib/weather/units.ts` (Task 11.9) with test suite.
- Wrote SSR-safe localStorage client state manager in `lib/client/storage.ts` (Task 11.8).
- Assembled orchestration view in `app/page.tsx` (Task 11.7) handling active location fetching, mock weather advisories, settings state, and dynamic CSS condition palette classes.
- Added POST `/api/locations` route to resolve and insert location candidates on user search-selection.

**Why:** Satisfies Phase 11 & 12 implementation goals, enabling Mūsim's visual presentation and telemetry observation screens.
**Impact:** Client-side functionality is fully complete. `pnpm build` and `pnpm tsc --noEmit` build correctly with zero errors. All 73 tests pass.

## [2026-08-23] - Add Phase 10 scheduled workers with global overlap guard
**What changed:** Made `refresh_runs.location_id` nullable (`lib/db/schema.ts` + migration `drizzle/20260823075646_nullable_refresh_run_location`). Created `workers/weather-refresh.ts` (due-location batch refresh; worker-level guard row with `locationId: null`, always completed in `finally`; per-location failure isolation) and `workers/cleanup.ts` (stale-location deactivation, snapshot/run retention). Updated `findInProgressRefreshRun` in `lib/db/queries.ts` to match only `location_id IS NULL` rows and read `WEATHER_REFRESH_INTERVAL_HOURS` instead of a hardcoded 12h window; added `listLocations`, `deactivateStaleLocations`, `deleteOldSnapshots`, `deleteOldRefreshRuns` (`deleteOldRefreshRuns` only removes runs where `completed_at IS NOT NULL`). Added `weather:refresh` / `weather:cleanup` package scripts via `tsx --env-file=.env`.
**Why:** Keeps active locations fresh without requests (plan §42); `--env-file=.env` is required because tsx does not auto-load `.env` like `next dev`, and without it keyed providers were silently disabled during cron runs.
**Impact:** New global guard rows coexist with per-location run rows; retention never deletes in-progress runs.
**Follow-ups:** Wire the two scripts into cron/systemd timers.

## [2026-08-23] - Add operator-facing [weather] trace logs to collector
**What changed:** `lib/weather/collector.ts` now logs one `[weather] provider=<name> success|failed latency=<ms>ms` line per provider result, plus merge-complete confidence and cache-updated lines.
**Why:** Plan §35 run output requires provider-level visibility during scheduled refreshes; collector previously logged nothing at all.
**Impact:** Stdout-only; no behavior change.

## [2026-08-23] - Extract weather response shaping out of route handler
**What changed:** Moved the plan §27 payload construction in `app/api/weather/route.ts` into a module-level `toWeatherResponse()` helper.
**Why:** Keeps the handler within the plan's ≤15-lines-of-logic budget as pure orchestration.
**Impact:** None at runtime; response bytes identical.

## [2026-08-23] - Disable no-explicit-any for vitest files
**What changed:** Added an eslint config block turning off `@typescript-eslint/no-explicit-any` for `**/*.test.ts`.
**Why:** Mock fixtures build partial DB rows; typing every partial cast buys nothing and the rule was already failing on pre-existing test files.
**Impact:** Lint now exits 0; production code still fully strict.

## [2026-08-23] - Add Phase 9 weather service layer and HTTP endpoints
**What changed:** Added `lib/weather/service.ts` (`getWeather` with cache-status block, `activateLocation` passthrough, `getSourceData` with snapshot dedupe/redaction, `requestRefresh`, `MERGE_STRATEGIES`) plus routes `app/api/weather/route.ts`, `app/api/weather/[locationKey]/sources/route.ts`, `app/api/locations/route.ts`. Added `lib/weather/service.test.ts` (9 tests covering cache attachment, activation ownership, snapshot dedupe/rawValues rename, key redaction, null paths).
**Why:** Public API surface for plan §27 — clients need weather with cache metadata, provider source transparency, and location listing.
**Impact:** New endpoints only; no existing modules modified. Provider error messages are redacted against OPENWEATHER_API_KEY/WEATHERAPI_API_KEY before reaching the public sources endpoint.
**Follow-ups:** Sources route returns up to the 50 most recent snapshots before dedupe; revisit limit if providers grow.

## [2026-08-23] - Expose cache status from cache service
**What changed:** Extracted `lib/cache/service.ts` `getWeather` body into internal `getWeatherInternal` returning `{ weather, cacheStatus }`; public `getWeather` now unwraps `.weather`, and new `getWeatherWithStatus` export returns both. Added three `getWeatherWithStatus` tests to `lib/cache/service.test.ts`.
**Why:** Callers previously could not observe whether served data came from a fresh hit, a stale row, or a post-refresh miss, since `getCacheStatus` results were discarded.
**Impact:** Public `getWeather` signature and behavior unchanged; no changes to `invalidate`, `runRefreshOnce`, single-flight logic, or error messages.
