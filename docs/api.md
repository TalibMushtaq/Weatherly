# Musim HTTP API

All responses are JSON. Errors use a consistent envelope:

```json
{ "error": { "code": "INVALID_REQUEST", "message": "Human-readable detail" } }
```

`Cache-Control` is set per endpoint; error responses are always `no-store`.
Weather, sources, location, and search endpoints are rate-limited per client
address (see `RATE_LIMIT_*`).

## `GET /api/weather?location=<key>`

Returns the merged current conditions and daily forecast. `location` must match
`^[a-z0-9-]+$` and refer to a registered location.

```json
{
  "location": {
    "id": 1,
    "key": "tokyo-jp",
    "name": "Tokyo",
    "country": "Japan",
    "countryCode": "JP",
    "latitude": 35.6895,
    "longitude": 139.6917,
    "timezone": "Asia/Tokyo"
  },
  "current": {
    "temperatureC": 19.1,
    "feelsLikeC": 18.2,
    "humidity": 51,
    "pressureHpa": 1021,
    "visibilityKm": 10,
    "precipitationProbability": 0,
    "uvIndex": 2,
    "wind": { "speedKmh": 4.2, "directionDegrees": 142, "directionLabel": "SE" },
    "condition": { "code": "clear", "label": "Clear" }
  },
  "daily": [
    {
      "date": "2026-11-13",
      "temperatureMinC": 10.4,
      "temperatureMaxC": 19.2,
      "precipitationProbability": 1,
      "condition": { "code": "partly_cloudy", "label": "Partly cloudy" },
      "sunrise": "2026-11-12T21:14:00.000Z",
      "sunset": "2026-11-13T07:35:00.000Z",
      "confidence": "high"
    }
  ],
  "fetchedAt": "2026-11-13T05:34:22.806Z",
  "confidence": "high",
  "sources": [{ "provider": "open-meteo", "fetchedAt": "…", "latencyMs": 1011 }],
  "schemaVersion": 2,
  "cache": { "status": "fresh", "nextRefreshAt": "2026-11-13T11:47:52.818Z" }
}
```

`cache.status` is `fresh`, `stale`, or `missing` when a refresh had to run.
`daily[].confidence` reflects how many providers covered that date.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_REQUEST` | Missing/malformed location key |
| 404 | `LOCATION_NOT_FOUND` | Key has never been registered |
| 429 | `RATE_LIMITED` | Per-client request budget exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |
| 503 | `WEATHER_UNAVAILABLE` | No cached data and all providers failed |

## `GET /api/weather/<locationKey>/sources`

Nerd-view telemetry: merged current values plus each provider's latest snapshot
from the refresh window that produced the cache entry. API keys in provider
errors are redacted.

- `404 LOCATION_NOT_FOUND` — unknown key.
- `404 NO_DATA` — known key with no cached weather yet.

## `GET /api/locations?page=<n>`

Lists up to 200 registered locations, most recently requested first.

```json
[{ "id": 1, "locationKey": "tokyo-jp", "name": "Tokyo", "country": "Japan",
   "countryCode": "JP", "adminArea": "Tokyo", "isActive": true,
   "lastRequestedAt": "…", "lastFetchedAt": "…", "nextFetchAt": "…",
   "requestCount": 4 }]
```

## `POST /api/locations`

Registers/updates a location. Body:

```json
{
  "id": 1850147,
  "name": "Tokyo",
  "country": "Japan",
  "countryCode": "JP",
  "adminArea": "Tokyo",
  "latitude": 35.6895,
  "longitude": 139.6917,
  "timezone": "Asia/Tokyo"
}
```

`id` and `adminArea` are optional. Coordinates are range-checked and `timezone`
must be a valid IANA zone. Returns `201` with `{ id, locationKey, created: true }`
on insert, or `200` with `created: false` on update.

## `GET /api/locations/search?q=<query>`

Proxies Open-Meteo geocoding (2–100 characters). Returns candidates including
`id`, `adminArea`, and a suggested `locationKey`. `502 PROVIDER_FAILURE` means
geocoding is temporarily unavailable.

## `GET /api/locations/reverse?lat=<n>&lon=<n>&timezone=<iana>`

Reverse-geocodes GPS coordinates through BigDataCloud and returns a
`LocationCandidate` (`name`, `country`, `countryCode`, `adminArea`, coordinates,
timezone). The client passes its browser timezone because reverse-geocoding
providers do not reliably return one. Coordinates are validated, the timezone
must be a real IANA zone, and the response is private-cacheable for a day.

## `GET /api/locations/guess`

IP-based fallback for the default city. The server uses the first
`x-forwarded-for` hop when it is public; loopback/private addresses fall back to
the server's egress IP. Uses `ipwho.is`, caches results per IP for an hour, and
returns a `LocationCandidate`. Rate-limited like the other discovery endpoints.

## Default location on first load

With no saved locations, the client tries:

1. `navigator.geolocation` (6s timeout, coarse accuracy) → `/api/locations/reverse`
2. `/api/locations/guess` (IP)
3. Built-in Tokyo fallback

The chosen candidate is registered through `POST /api/locations` and stored in
localStorage. GPS requires a secure context (HTTPS or localhost).

## `GET /api/health`

```json
{
  "status": "ok",
  "database": { "status": "ok", "migrations": 1 },
  "locations": { "total": 1, "active": 1 },
  "lastRefreshRun": { "status": "completed", "providersSucceeded": 3, "…": "…" },
  "refreshRuns": { "windowHours": 24, "total": 2, "completed": 2, "failed": 0, "avgDurationMs": 1400 },
  "memoryCache": { "size": 1, "maxSize": 100, "hits": 12, "misses": 2, "evictions": 0, "expirations": 0 },
  "providers": { "open-meteo": true, "openweather": true, "weatherapi": true },
  "latencyMs": 2,
  "timestamp": "…"
}
```

`status` becomes `degraded` when the latest run failed. The endpoint returns
`503` if PostgreSQL cannot be probed.

## `GET /api/cron/refresh`

Protected scheduler endpoint that runs the same refresh worker as
`pnpm weather:refresh`. Requires `Authorization: Bearer $CRON_SECRET` or
`x-cron-secret`. Used by Vercel Cron; `maxDuration` is 60s.

## `GET /api/cron/cleanup`

Protected scheduler endpoint for retention/lock cleanup. Same authentication as
the refresh cron. Runs deactivation, snapshot/run pruning, stale-lock recovery,
and `ANALYZE`.
