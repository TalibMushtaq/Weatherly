# Musim backend

Weather aggregation service for Musim: three free-tier providers are fetched,
normalized, merged, cached in SQLite, and served through Next.js route handlers.
Background workers keep active locations fresh.

## Setup

```bash
pnpm install
cp .env.example .env      # fill in provider keys
pnpm db:migrate           # creates data/musim.db and applies drizzle migrations
pnpm dev
```

`data/` is gitignored. The DB client creates it on demand, and `db:migrate` is
idempotent, so run it on every fresh checkout and deploy.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js app |
| `pnpm db:generate` | Generate a migration after editing `lib/db/schema.ts` |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm weather:refresh` | Refresh all due locations (cron/systemd timer) |
| `pnpm weather:cleanup` | Deactivate stale locations, prune old snapshots/runs, close stale refresh locks, optimize SQLite |
| `pnpm test` / `pnpm typecheck` / `pnpm check` | Verification |

## Backend layout

- `lib/providers/*` — provider clients returning canonical units.
- `lib/weather/normalize.ts` — provider payload → partial weather.
- `lib/weather/merge.ts` — per-field merge (median/max/majority) + per-day confidence.
- `lib/cache/service.ts` — memory + SQLite cache with stale fallback.
- `lib/weather/collector.ts` — provider fan-out, snapshots, transactional cache write.
- `workers/*` — scheduled refresh and retention jobs.
- `app/api/*` — HTTP surface. `GET /api/health` probes SQLite, reports migration
  count, the latest refresh run, and which providers are configured.

## Scheduling

Run both workers from cron or systemd timers. Example crontab (every 30 minutes;
the due query decides which locations actually refresh, and the run guard skips
overlapping executions):

```cron
*/30 * * * * cd /path/to/musim && pnpm weather:refresh >> refresh.log 2>&1
17 3 * * *   cd /path/to/musim && pnpm weather:cleanup >> cleanup.log 2>&1
```

## Environment

See `.env.example`. `DATABASE_URL` is used by the app, workers, drizzle-kit, and
the migration script.

## Default location

With no saved cities, the client requests a coarse GPS fix and reverse-geocodes
it server-side. If GPS is unavailable, denied, or reverse-geocoding fails, the
server looks up the client's public IP (falling back to the server egress IP in
local development). Tokyo remains the final fallback. The detected candidate is
registered as a normal saved location.

## HTTP policy
- `GET /api/weather` and `/sources` are private-cached for 60s/30s; errors are
  never cached.
- Geocoding search is public-cached for 5 minutes.
- A per-process fixed-window rate limit applies to weather, sources, locations,
  and search. It keys on `x-forwarded-for`/`x-real-ip` (falling back to a single
  local bucket). Configure with `RATE_LIMIT_*`. If you run multiple Next
  instances, put a shared limiter in the reverse proxy.

Full endpoint shapes and error codes are documented in [`docs/api.md`](docs/api.md).
