import { z } from "zod";
import { getLatestWeatherCache, getLocationByKey, getProviderSnapshotsSince } from "@/lib/db/queries";
import { getWeatherWithStatus, type CacheStatus } from "@/lib/cache/service";
import { activateLocation as activateLocationRow } from "@/lib/locations/service";
import { redactSecrets } from "@/lib/log/redact";
import type { ProviderSourceData } from "@/lib/weather/contract";
import type { NormalizedWeather } from "@/lib/weather/types";

export type { ProviderSourceData } from "@/lib/weather/contract";

export const MERGE_STRATEGIES: Record<string, string> = {
  temperature: "median",
  feelsLike: "median",
  humidity: "median",
  pressureHpa: "median",
  visibilityKm: "median",
  precipitationProbability: "median",
  uvIndex: "max-coverage",
  windSpeed: "median",
  windDirection: "circular-mean",
  condition: "majority",
};

// Snapshots are written at the start of a refresh and the cache row at the end,
// so a small window comfortably covers one run without picking up stale rows.
const SNAPSHOT_WINDOW_MINUTES = 15;

export async function getWeather(
  locationKey: string
): Promise<
  NormalizedWeather & {
    cacheStatus: CacheStatus;
    cache: { status: CacheStatus; nextRefreshAt: string | null };
  }
> {
  const { weather, cacheStatus } = await getWeatherWithStatus(locationKey);
  // Read AFTER the cache call so a cold-start refresh that just set next_fetch_at becomes visible
  const loc = await getLocationByKey(locationKey);
  return {
    ...weather,
    cacheStatus,
    cache: { status: cacheStatus, nextRefreshAt: loc?.nextFetchAt ?? null },
  };
}

export function activateLocation(
  locationKey: string
): Promise<{ id: number; locationKey: string } | null> {
  return activateLocationRow(locationKey);
}

export async function getSourceData(locationKey: string): Promise<ProviderSourceData | null> {
  const loc = await getLocationByKey(locationKey);
  if (!loc) return null;

  const cache = await getLatestWeatherCache(loc.id);
  if (!cache) return null;

  const parsed = safeParseWeather(cache.normalizedData);
  if (!parsed) return null;

  const since = new Date(
    new Date(cache.fetchedAt).getTime() - SNAPSHOT_WINDOW_MINUTES * 60 * 1000
  ).toISOString();
  const rows = await getProviderSnapshotsSince(loc.id, since);

  // Rows arrive newest-first; the first occurrence per provider is its newest snapshot
  const seen = new Set<string>();
  const providers: ProviderSourceData["providers"] = [];
  for (const row of rows) {
    if (seen.has(row.provider)) continue;
    seen.add(row.provider);
    const rawValues = row.success && row.rawData ? parseRawValues(row.rawData) : undefined;
    providers.push({
      name: row.provider,
      success: row.success,
      latencyMs: row.latencyMs,
      errorMessage: redactSecrets(row.errorMessage),
      ...(rawValues ? { rawValues } : {}),
    });
  }

  return {
    locationKey,
    fetchedAt: cache.fetchedAt,
    nextRefreshAt: loc.nextFetchAt ?? null,
    mergedValues: parsed.current,
    providers,
    mergeStrategies: MERGE_STRATEGIES,
  };
}

function safeParseWeather(raw: string): NormalizedWeather | null {
  try {
    return JSON.parse(raw) as NormalizedWeather;
  } catch {
    return null;
  }
}

// Raw provider error strings are redacted before they reach the public sources endpoint
const RawCurrentSchema = z.object({
  current: z.object({
    temperature: z.number(),
    humidity: z.number(),
    pressure: z.number(),
    windSpeed: z.number(),
    // OpenWeather's free tier now emits null instead of a fake zero.
    uvIndex: z.number().nullable().optional(),
  }),
});

function parseRawValues(rawData: string): ProviderSourceData["providers"][number]["rawValues"] {
  try {
    // Provider current fields are already canonical units; this is a pure rename.
    // Validating keeps a malformed snapshot from producing NaN in the nerd view.
    const parsed = RawCurrentSchema.parse(JSON.parse(rawData));
    const c = parsed.current;
    return {
      temperatureC: c.temperature,
      humidity: c.humidity,
      pressureHpa: c.pressure,
      windSpeedKmh: c.windSpeed,
      uvIndex: c.uvIndex ?? null,
    };
  } catch {
    return undefined;
  }
}
