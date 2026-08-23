# Changelog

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
