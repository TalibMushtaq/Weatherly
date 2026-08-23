import { weatherMemoryCache } from "./memory";
import { getLatestWeatherCache, getLocationByKey } from "@/lib/db/queries";
import { refresh } from "@/lib/weather/collector";
import type { NormalizedWeather } from "@/lib/weather/types";
import { CURRENT_SCHEMA_VERSION } from "@/lib/weather/types";

const FRESHNESS_HOURS = Number(process.env.CACHE_FRESHNESS_HOURS) || 6;

type CacheStatus = "fresh" | "stale" | "missing";

function getCacheStatus(fetchedAt: string | null | undefined): CacheStatus {
  if (!fetchedAt) return "missing";
  const ageMs = Date.now() - new Date(fetchedAt).getTime();
  return ageMs < FRESHNESS_HOURS * 3_600_000 ? "fresh" : "stale";
}

const inFlight = new Map<string, Promise<void>>();

async function runRefreshOnce(locationKey: string): Promise<void> {
  if (inFlight.has(locationKey)) {
    return inFlight.get(locationKey)!;
  }
  const p = refresh(locationKey).finally(() => inFlight.delete(locationKey));
  inFlight.set(locationKey, p);
  return p;
}

export function invalidate(locationKey: string): void {
  const cacheKey = `weather:${locationKey}`;
  weatherMemoryCache.delete(cacheKey);
}

async function getWeatherInternal(
  locationKey: string
): Promise<{ weather: NormalizedWeather; cacheStatus: CacheStatus }> {
  const cacheKey = `weather:${locationKey}`;

  // 1. Check memory cache
  const memData = weatherMemoryCache.get(cacheKey);
  if (memData) {
    if (getCacheStatus(memData.fetchedAt) === "fresh" && memData.schemaVersion === CURRENT_SCHEMA_VERSION) {
      return { weather: memData, cacheStatus: "fresh" };
    }
  }

  // 2. Check SQLite
  const location = getLocationByKey(locationKey);
  if (!location) {
    throw new Error(`Location not found: ${locationKey}`);
  }

  const dbRow = getLatestWeatherCache(location.id);

  if (dbRow && dbRow.schemaVersion === CURRENT_SCHEMA_VERSION) {
    const dbData = JSON.parse(dbRow.normalizedData) as NormalizedWeather;
    const status = getCacheStatus(dbRow.fetchedAt);

    if (status === "fresh") {
      weatherMemoryCache.set(cacheKey, dbData);
      return { weather: dbData, cacheStatus: "fresh" };
    } else if (status === "stale") {
      weatherMemoryCache.set(cacheKey, dbData);
      // Fire background refresh, do not await
      runRefreshOnce(locationKey).catch((err) => {
        console.error(`Background refresh failed for ${locationKey}:`, err);
      });
      return { weather: dbData, cacheStatus: "stale" };
    }
  }

  // 3. Missing or schema mismatch
  await runRefreshOnce(locationKey);

  const newDbRow = getLatestWeatherCache(location.id);
  if (!newDbRow || newDbRow.schemaVersion < CURRENT_SCHEMA_VERSION) {
    throw new Error("Failed to fetch weather data");
  }

  const newData = JSON.parse(newDbRow.normalizedData) as NormalizedWeather;
  weatherMemoryCache.set(cacheKey, newData);
  // Reported as "fresh" rather than "missing": after a successful awaited refresh the data is brand-new
  return { weather: newData, cacheStatus: "fresh" };
}

export async function getWeather(locationKey: string): Promise<NormalizedWeather> {
  return (await getWeatherInternal(locationKey)).weather;
}

export async function getWeatherWithStatus(
  locationKey: string
): Promise<{ weather: NormalizedWeather; cacheStatus: CacheStatus }> {
  return getWeatherInternal(locationKey);
}
