# Weatherly

Weather aggregation app: three providers are fetched, normalized, merged, and
cached in PostgreSQL (Neon), then served through Next.js route handlers. The
dashboard is mobile-first and currently ships with a beta notice and `noindex`.

## Setup

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL + provider keys
pnpm db:migrate               # apply Postgres migrations to Neon/local Postgres
pnpm dev
```

Use the **pooled** Neon connection string (`...-pooler...`) for the app. Set
`DATABASE_URL` for the app, workers, Drizzle, and the migration runner.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js app |
| `pnpm db:generate` | Generate a migration after editing `lib/db/schema.ts` |
| `pnpm db:migrate` | Apply pending migrations (plain Node, no tsx) |
| `pnpm weather:refresh` | Refresh all due locations |
| `pnpm weather:cleanup` | Deactivate stale locations, prune data, close stale locks, `ANALYZE` |
| `pnpm test` / `pnpm typecheck` / `pnpm check` | Verification |

## Backend layout

- `lib/providers/*` — provider clients returning canonical units.
- `lib/weather/normalize.ts` — provider payload → partial weather.
- `lib/weather/merge.ts` — per-field merge + per-day confidence.
- `lib/cache/service.ts` — PostgreSQL + memory cache with stale fallback.
- `lib/weather/collector.ts` — provider fan-out, snapshots, transactional write.
- `workers/*` — refresh and retention runners; also exposed via cron routes.
- `app/api/*` — HTTP surface. `GET /api/health` probes Postgres and reports
  migrations, locations, the last run, and cache statistics.

`drizzle/sqlite-legacy/` keeps the retired SQLite migrations for history; it is
not applied by the Postgres migrator.

## Caching

- **Server memory:** bounded LRU with per-entry TTL and hit/miss/eviction stats,
  exposed by `/api/health`.
- **PostgreSQL:** one `weather_cache` row per location plus provider snapshots.
- **Browser:** TTL cache with in-flight request dedupe for weather, sources,
  search, reverse geocoding, and IP discovery.
- **HTTP:** private cache headers for weather/sources, public 5-minute cache for
  search, `no-store` for errors and health.

## Default location

With no saved cities, the client requests a coarse GPS fix and reverse-geocodes
it server-side. If GPS is unavailable, denied, or reverse-geocoding fails, the
server looks up the client's public IP (falling back to the server egress IP in
local development). Tokyo remains the final fallback.

## Beta mode

`NEXT_PUBLIC_BETA=true` (default) enables:

- a first-run beta disclosure stored in localStorage;
- persistent beta badges in the sidebar/header;
- `noindex` metadata and a disallow-all `robots.txt`.

Set `NEXT_PUBLIC_BETA=false` after launch to remove all three.

## Scheduling

### Vercel

`vercel.json` defines cron jobs that call protected routes:

- `GET /api/cron/refresh` (every 6 hours)
- `GET /api/cron/cleanup` (daily)

Set `CRON_SECRET` in Vercel; Vercel sends `Authorization: Bearer $CRON_SECRET`.
The routes also accept `x-cron-secret` for manual runs. Vercel Hobby restricts
cron frequency to daily; on Hobby either lower the schedules or trigger the
routes from an external scheduler (GitHub Actions, cron-job.org, etc.).

### VPS / Docker

Run the workers from cron or systemd:

```cron
0 */6 * * * cd /path/to/Weatherly && pnpm weather:refresh >> refresh.log 2>&1
30 3 * * *  cd /path/to/Weatherly && pnpm weather:cleanup >> cleanup.log 2>&1
```

`docker compose up -d --build` uses `.env.production`; the container applies
migrations on start. Postgres is external (Neon), so there is no database volume.

## Production notes

- Run `pnpm db:migrate` after deployment or as a release step. It is idempotent.
- Use the Neon pooled URL; keep `PG_POOL_MAX` small (3 is a good serverless start).
- Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS URL. GPS requires HTTPS/localhost.
- Keep rate limiting in mind: it is per Next process. Vercel instances each keep
  their own bucket; use a shared limiter at the edge if that matters.
- Back up Neon with its built-in PITR/backup policy. No local SQLite file exists.
- Health: `GET /api/health` returns 503 if Postgres cannot be probed.

## Environment

See `.env.example` and `.env.production.example`. All settings are validated at
startup; malformed values fail fast.

## Production

Deployment details for Vercel + Neon + the `musim.dartalib.tech` domain are in
[`docs/deployment.md`](docs/deployment.md). Docker/VPS remains supported: the
container applies migrations on start and talks to the same PostgreSQL database.

Full endpoint shapes and error codes are documented in [`docs/api.md`](docs/api.md).
