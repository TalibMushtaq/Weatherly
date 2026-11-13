import { z } from "zod";

/**
 * All runtime tunables live here so invalid values fail at startup instead of
 * silently falling back to a default deep inside a request.
 */
const envInt = (name: string, fallback: number, min: number, max: number) =>
  z.coerce
    .number()
    .int()
    .min(min, `${name} must be at least ${min}`)
    .max(max, `${name} must be at most ${max}`)
    .default(fallback);

const envBool = (fallback: boolean) =>
  z
    .enum(["true", "false"])
    .default(fallback ? "true" : "false")
    .transform((value) => value === "true");

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://postgres:postgres@localhost:5432/musim"),
  PG_POOL_MAX: envInt("PG_POOL_MAX", 5, 1, 50),

  OPEN_METEO_ENABLED: envBool(true),
  OPENWEATHER_ENABLED: envBool(false),
  WEATHERAPI_ENABLED: envBool(false),

  WEATHER_REFRESH_INTERVAL_HOURS: envInt("WEATHER_REFRESH_INTERVAL_HOURS", 6, 1, 168),
  REFRESH_JITTER_MINUTES: envInt("REFRESH_JITTER_MINUTES", 15, 0, 1440),
  CACHE_FRESHNESS_HOURS: envInt("CACHE_FRESHNESS_HOURS", 6, 1, 168),
  LOCATION_ACTIVE_WINDOW_HOURS: envInt("LOCATION_ACTIVE_WINDOW_HOURS", 24, 1, 8760),
  REFRESH_LOCK_STALE_MINUTES: envInt("REFRESH_LOCK_STALE_MINUTES", 15, 1, 1440),

  PROVIDER_TIMEOUT_MS: envInt("PROVIDER_TIMEOUT_MS", 8000, 500, 60_000),
  PROVIDER_RETRY_ATTEMPTS: envInt("PROVIDER_RETRY_ATTEMPTS", 1, 0, 5),
  PROVIDER_RETRY_BASE_MS: envInt("PROVIDER_RETRY_BASE_MS", 250, 0, 10_000),
  GEOCODING_TIMEOUT_MS: envInt("GEOCODING_TIMEOUT_MS", 8000, 500, 60_000),

  PROVIDER_SNAPSHOT_RETENTION_DAYS: envInt("PROVIDER_SNAPSHOT_RETENTION_DAYS", 30, 1, 3650),
  MEMORY_CACHE_MAX_SIZE: envInt("MEMORY_CACHE_MAX_SIZE", 100, 1, 10_000),

  RATE_LIMIT_ENABLED: envBool(true),
  RATE_LIMIT_WINDOW_MS: envInt("RATE_LIMIT_WINDOW_MS", 60_000, 1_000, 3_600_000),
  RATE_LIMIT_MAX_REQUESTS: envInt("RATE_LIMIT_MAX_REQUESTS", 120, 1, 100_000),
});

// Convert the env-style names once so call sites read like normal code.
const ConfigSchema = EnvSchema.transform((env) => ({
  nodeEnv: env.NODE_ENV,
  databaseUrl: env.DATABASE_URL,
  pgPoolMax: env.PG_POOL_MAX,
  openMeteoEnabled: env.OPEN_METEO_ENABLED,
  openweatherEnabled: env.OPENWEATHER_ENABLED,
  weatherApiEnabled: env.WEATHERAPI_ENABLED,
  refreshIntervalHours: env.WEATHER_REFRESH_INTERVAL_HOURS,
  refreshJitterMinutes: env.REFRESH_JITTER_MINUTES,
  cacheFreshnessHours: env.CACHE_FRESHNESS_HOURS,
  locationActiveWindowHours: env.LOCATION_ACTIVE_WINDOW_HOURS,
  refreshLockStaleMinutes: env.REFRESH_LOCK_STALE_MINUTES,
  providerTimeoutMs: env.PROVIDER_TIMEOUT_MS,
  providerRetryAttempts: env.PROVIDER_RETRY_ATTEMPTS,
  providerRetryBaseMs: env.PROVIDER_RETRY_BASE_MS,
  geocodingTimeoutMs: env.GEOCODING_TIMEOUT_MS,
  snapshotRetentionDays: env.PROVIDER_SNAPSHOT_RETENTION_DAYS,
  memoryCacheMaxSize: env.MEMORY_CACHE_MAX_SIZE,
  rateLimitEnabled: env.RATE_LIMIT_ENABLED,
  rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
  rateLimitMaxRequests: env.RATE_LIMIT_MAX_REQUESTS,
}));

export type Config = z.infer<typeof ConfigSchema>;

let cached: Config | undefined;

export function getConfig(): Config {
  if (!cached) {
    cached = ConfigSchema.parse(process.env);
  }
  return cached;
}

// Tests stub process.env and need the next getConfig() call to re-parse it.
export function resetConfigForTests(): void {
  cached = undefined;
}
