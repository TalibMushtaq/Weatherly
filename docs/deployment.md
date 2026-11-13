# Deploying Mūsim on Vercel

Target setup:

- **Host:** Vercel
- **Domain:** `musim.dartalib.tech`
- **Database:** Neon PostgreSQL, Singapore (`ap-southeast-1`)
- **Scheduler:** Vercel Cron → `/api/cron/*`
- **Region:** `sin1` (see `vercel.json`)

The app no longer uses local SQLite or long-running worker processes.

## 1. Database

Use the **pooled** Neon connection string (the host contains `-pooler`). Apply
migrations once before the first deploy and after each migration:

```bash
DATABASE_URL='postgresql://…-pooler…/neondb?sslmode=require' pnpm db:migrate
```

Migrations create `locations`, `weather_cache`, `provider_snapshots`,
`refresh_runs`, indexes, and Drizzle's `drizzle.__drizzle_migrations` table.

Recommended settings:

- `PG_POOL_MAX=3` for serverless
- Neon PITR/backups enabled
- Keep the direct (non-pooled) URL available for manual maintenance

## 2. Vercel project

Import the GitHub repository, then configure:

| Setting | Value |
| --- | --- |
| Framework | Next.js |
| Install command | `pnpm install --frozen-lockfile` |
| Build command | `pnpm build` |
| Node version | 22 |
| Function region | `sin1` |

Environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** PostgreSQL URL |
| `PG_POOL_MAX` | `3` |
| `OPEN_METEO_ENABLED` | `true` |
| `OPENWEATHER_ENABLED` | `true` |
| `OPENWEATHER_API_KEY` | your key |
| `WEATHERAPI_ENABLED` | `true` |
| `WEATHERAPI_API_KEY` | your key |
| `NEXT_PUBLIC_SITE_URL` | `https://musim.dartalib.tech` |
| `NEXT_PUBLIC_BETA` | `true` |
| `CRON_SECRET` | long random value, e.g. `openssl rand -hex 32` |
| Optional | `RATE_LIMIT_*`, `PROVIDER_*`, `CACHE_FRESHNESS_HOURS`, etc. |

`NEXT_PUBLIC_BETA=true` keeps the beta badge, first-run disclosure, and
`noindex`. Set it to `false` only when you are ready for search indexing.

## 3. Domain

In Vercel → Project → Settings → Domains, add `musim.dartalib.tech`.

- If `dartalib.tech` uses Vercel nameservers, the record is created automatically.
- Otherwise add a DNS record at your DNS provider:
  - CNAME: `musim` → `cname.vercel-dns.com`
  - Or, for a Vercel-recommended apex setup, use the A/ALIAS records Vercel shows.
- Vercel provisions and renews the TLS certificate. GPS requires this HTTPS
  origin (or `localhost`) to work.

## 4. Cron

`vercel.json` schedules:

- `/api/cron/refresh` every 6 hours
- `/api/cron/cleanup` daily at 03:30 UTC

Set `CRON_SECRET`; Vercel sends `Authorization: Bearer $CRON_SECRET`. The routes
also accept `x-cron-secret` for manual invocation.

> Vercel Hobby limits cron frequency and job count. On Hobby, reduce the
> schedules to daily or trigger the same endpoints from an external scheduler
> (GitHub Actions, cron-job.org, a small VPS). Pro supports the included
> six-hourly/daily schedule.

## 5. Verify

```bash
curl https://musim.dartalib.tech/api/health
curl https://musim.dartalib.tech/robots.txt
```

Expected while beta is enabled:

- health `status: "ok"`, `database.status: "ok"`, migration count ≥ 1
- `robots.txt` disallows all crawling
- first visit shows the beta disclosure, then the GPS/IP default city flow
- provider calls write to Neon and appear in `/api/health` run metrics

## 6. Operational notes

- Migrations are not run automatically by the Vercel build. Run
  `pnpm db:migrate` as a release step, or from CI against the same Neon database.
- In-memory caches/rate limits are per Vercel instance. The PostgreSQL cache and
  `Cache-Control` headers remain the durable layer; use an edge rate limiter if
  per-instance buckets become insufficient.
- Function duration is capped at 60s for cron routes. If the location count grows,
  batch the refresh worker or move it to a queue.
- Old SQLite migrations are archived under `drizzle/sqlite-legacy/` and are not
  applied.
