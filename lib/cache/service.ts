import { weatherMemoryCache } from "./memory";
import { getLatestWeatherCache, getLocationByKey } from "@/lib/db/queries";
import { refresh } from "@/lib/weather/collector";
import type { NormalizedWeather } from "@/lib/weather/types";
import { CURRENT_SCHEMA_VERSION } from "@/lib/weather/types";
import { getConfig } from "@/lib/config/env";

export type CacheStatus = "fresh" | "stale" | "missing";

type CacheRow = {
  normalizedData: string;
  fetchedAt: string;
  expiresAt?: string | null;
  schemaVersion: number;
};

function isMemoryFresh(fetchedAt: string): boolean {
  const ageMs = Date.now() - new Date(fetchedAt).getTime();
  return ageMs < getConfig().cacheFreshnessHours * 3_600_000;
}

function isRowFresh(row: CacheRow): boolean {
  // expiresAt is written by the collector alongside the next fetch time, so a
  // request and the worker share one definition of "fresh". Fall back for rows
  // written by older versions that still had a usable timestamp.
  if (row.expiresAt) {
    return Date.now() < new Date(row.expiresAt).getTime();
  }
  return isMemoryFresh(row.fetchedAt);
}

function parsePayload(row: CacheRow): NormalizedWeather | null {
  try {
    return JSON.parse(row.normalizedData) as NormalizedWeather;
  } catch {
    // A truncated JSON payload must be treated as a miss, not crash the route
    // forever; the next successful refresh replaces the row.
    return null;
  }
}

const inFlight = new Map<string, Promise<void>>();

async function runRefreshOnce(locationKey: string): Promise<void> {
  if (inFlight.has(locationKey)) {
    return inFlight.get(locationKey)!;
  }
  const p = refresh(locationKey)
    .then(() => invalidate(locationKey))
    .finally(() => inFlight.delete(locationKey));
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
  if (
    memData &&
    isMemoryFresh(memData.fetchedAt) &&
    memData.schemaVersion === CURRENT_SCHEMA_VERSION
  ) {
    return { weather: memData, cacheStatus: "fresh" };
  }

  // 2. Check SQLite
  const location = await getLocationByKey(locationKey);
  if (!location) {
    throw new Error(`Location not found: ${locationKey}`);
  }

  const dbRow = await getLatestWeatherCache(location.id);
  const dbData = dbRow ? parsePayload(dbRow) : null;

  if (dbRow && dbData && dbRow.schemaVersion === CURRENT_SCHEMA_VERSION) {
    if (isRowFresh(dbRow)) {
      weatherMemoryCache.set(cacheKey, dbData);
      return { weather: dbData, cacheStatus: "fresh" };
    }

    weatherMemoryCache.set(cacheKey, dbData);
    // Fire background refresh, do not await
    runRefreshOnce(locationKey).catch((err) => {
      console.error(`Background refresh failed for ${locationKey}:`, err);
    });
    return { weather: dbData, cacheStatus: "stale" };
  }

  // 3. Missing, corrupt, or schema mismatch. Try a refresh, but keep serving
  // the old payload if providers are down (especially important right after a
  // schema-version bump, when every location needs an on-demand refresh).
  try {
    await runRefreshOnce(locationKey);
  } catch (err) {
    if (dbData) {
      weatherMemoryCache.set(cacheKey, dbData);
      return { weather: dbData, cacheStatus: "stale" };
    }
    throw err;
  }

  const newDbRow = await getLatestWeatherCache(location.id);
  const newData = newDbRow ? parsePayload(newDbRow) : null;
  if (!newDbRow || !newData || newDbRow.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    if (dbData) {
      weatherMemoryCache.set(cacheKey, dbData);
      return { weather: dbData, cacheStatus: "stale" };
    }
    throw new Error("Failed to fetch weather data");
  }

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
