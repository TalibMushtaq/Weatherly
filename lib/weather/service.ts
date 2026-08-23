import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { providerSnapshots } from "@/lib/db/schema";
import { getLocationByKey, getLatestWeatherCache } from "@/lib/db/queries";
import { getWeatherWithStatus } from "@/lib/cache/service";
import { activateLocation as activateLocationRow } from "@/lib/locations/service";
import { refresh } from "@/lib/weather/collector";
import type { NormalizedWeather } from "@/lib/weather/types";

type CacheStatus = "fresh" | "stale" | "missing";

export type ProviderSourceData = {
  locationKey: string;
  fetchedAt: string;
  nextRefreshAt: string | null;
  mergedValues: NormalizedWeather["current"];
  providers: Array<{
    name: string;
    success: boolean;
    latencyMs: number | null;
    errorMessage: string | null;
    rawValues?: {
      temperatureC: number;
      humidity: number;
      pressureHpa: number;
      windSpeedKmh: number;
      uvIndex: number;
    };
  }>;
  mergeStrategies: Record<string, string>;
};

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
  const loc = getLocationByKey(locationKey);
  return {
    ...weather,
    cacheStatus,
    cache: { status: cacheStatus, nextRefreshAt: loc?.nextFetchAt ?? null },
  };
}

export function activateLocation(locationKey: string): { id: number; locationKey: string } | null {
  return activateLocationRow(locationKey);
}

export function getSourceData(locationKey: string): ProviderSourceData | null {
  const loc = getLocationByKey(locationKey);
  if (!loc) return null;

  const cache = getLatestWeatherCache(loc.id);
  if (!cache) return null;

  const parsed = JSON.parse(cache.normalizedData) as NormalizedWeather;

  const rows = db
    .select()
    .from(providerSnapshots)
    .where(eq(providerSnapshots.locationId, loc.id))
    .orderBy(desc(providerSnapshots.fetchedAt))
    .limit(50)
    .all();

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

export async function requestRefresh(locationKey: string): Promise<void> {
  await refresh(locationKey);
}

// OpenWeather error strings embed request URLs containing the appid key, and these messages reach the public sources endpoint
function redactSecrets(message: string | null): string | null {
  if (!message) return null;
  let result = message;
  for (const secret of [process.env.OPENWEATHER_API_KEY, process.env.WEATHERAPI_API_KEY]) {
    if (secret) result = result.replaceAll(secret, "[REDACTED]");
  }
  return result;
}

function parseRawValues(rawData: string): ProviderSourceData["providers"][number]["rawValues"] {
  try {
    // Provider current fields are already canonical units; this is a pure rename
    const parsed = JSON.parse(rawData) as { current?: Record<string, unknown> };
    const c = parsed.current;
    if (!c) return undefined;
    return {
      temperatureC: c.temperature as number,
      humidity: c.humidity as number,
      pressureHpa: c.pressure as number,
      windSpeedKmh: c.windSpeed as number,
      uvIndex: c.uvIndex as number,
    };
  } catch {
    return undefined;
  }
}
