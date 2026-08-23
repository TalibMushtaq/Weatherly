import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { locations, weatherCache } from "@/lib/db/schema";
import type { WeatherProvider } from "@/lib/providers/types";
import { openMeteoProvider } from "@/lib/providers/open-meteo";
import { openWeatherProvider } from "@/lib/providers/openweather";
import { weatherApiProvider } from "@/lib/providers/weatherapi";
import { normalizeWeather } from "./normalize";
import { mergeWeather } from "./merge";
import {
  startRefreshRun,
  completeRefreshRun,
  insertProviderSnapshot,
} from "@/lib/db/queries";
import { CURRENT_SCHEMA_VERSION } from "./types";

const REFRESH_INTERVAL_HOURS = Number(process.env.WEATHER_REFRESH_INTERVAL_HOURS) || 6;
const JITTER_MINUTES = Number(process.env.REFRESH_JITTER_MINUTES) || 15;

function getEnabledProviders(): WeatherProvider[] {
  const providers: WeatherProvider[] = [];
  if (process.env.OPEN_METEO_ENABLED !== "false") providers.push(openMeteoProvider);
  if (process.env.OPENWEATHER_ENABLED === "true" && process.env.OPENWEATHER_API_KEY) providers.push(openWeatherProvider);
  if (process.env.WEATHERAPI_ENABLED === "true" && process.env.WEATHERAPI_API_KEY) providers.push(weatherApiProvider);
  return providers;
}

function jitterMs(): number {
  return Math.floor(Math.random() * JITTER_MINUTES * 60 * 1000);
}

function nextFetchAt(): string {
  const ms = REFRESH_INTERVAL_HOURS * 60 * 60 * 1000 + jitterMs();
  return new Date(Date.now() + ms).toISOString();
}

export async function refresh(locationKey: string): Promise<void> {
  const location = db
    .select()
    .from(locations)
    .where(eq(locations.locationKey, locationKey))
    .get();

  if (!location) {
    throw new Error(`Location not found: ${locationKey}`);
  }

  const run = startRefreshRun({
    locationId: location.id,
    startedAt: new Date().toISOString(),
  });

  const providers = getEnabledProviders();
  const results = await Promise.allSettled(
    providers.map(async (provider) => {
      const start = Date.now();
      try {
        const data = await provider.getWeather(location.latitude, location.longitude);
        const latencyMs = Date.now() - start;
        return { provider: provider.name, success: true as const, data, latencyMs };
      } catch (err) {
        const latencyMs = Date.now() - start;
        return {
          provider: provider.name,
          success: false as const,
          latencyMs,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );

  const locationRow = {
    id: location.id,
    name: location.name,
    country: location.country ?? "",
    countryCode: location.countryCode ?? "",
    latitude: location.latitude,
    longitude: location.longitude,
    timezone: location.timezone,
  };

  const successes: Array<{ provider: string; data: Awaited<ReturnType<WeatherProvider["getWeather"]>>; latencyMs: number }> = [];

  for (const result of results) {
    const settled = result.status === "fulfilled" ? result.value : null;
    const providerName = settled?.provider ?? "unknown";
    const latencyMs = settled?.latencyMs ?? 0;
    const success = settled?.success ?? false;
    const errorMessage =
      settled && !settled.success ? (settled as { error?: string }).error ?? null : null;

    insertProviderSnapshot({
      locationId: location.id,
      provider: providerName,
      success,
      errorMessage,
      latencyMs,
      rawData: settled && settled.success ? JSON.stringify(settled.data) : null,
      fetchedAt: new Date().toISOString(),
    });

    // Operator-facing refresh trace; consumed by the scheduled worker's run output
    console.log(
      `[weather] provider=${providerName} ` +
        (success
          ? `success latency=${latencyMs}ms`
          : `failed latency=${latencyMs}ms${errorMessage ? ` error=${errorMessage}` : ""}`)
    );

    if (settled?.success && settled.data) {
      successes.push(settled);
    }
  }

  if (successes.length === 0) {
    completeRefreshRun(run.id, {
      completedAt: new Date().toISOString(),
      providersAttempted: providers.length,
      providersSucceeded: 0,
      status: "failed",
      error: "All providers failed",
    });
    return;
  }

  const partials = successes.map((s) => normalizeWeather(s.data, locationRow, s.latencyMs));
  const merged = mergeWeather(partials);

  console.log(`[weather] merge complete confidence=${merged.confidence}`);

  merged.sources = successes.map((s) => ({
    provider: s.provider,
    fetchedAt: s.data.fetchedAt,
    latencyMs: s.latencyMs,
  }));

  const now = new Date().toISOString();
  const expires = nextFetchAt();

  db.insert(weatherCache).values({
    locationId: location.id,
    normalizedData: JSON.stringify(merged),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    fetchedAt: now,
    expiresAt: expires,
    createdAt: now,
    updatedAt: now,
  }).run();

  db.update(locations)
    .set({
      isActive: true,
      lastFetchedAt: now,
      nextFetchAt: expires,
      updatedAt: now,
    })
    .where(eq(locations.id, location.id))
    .run();

  console.log(`[weather] cache updated location=${locationKey}`);

  completeRefreshRun(run.id, {
    completedAt: new Date().toISOString(),
    providersAttempted: providers.length,
    providersSucceeded: successes.length,
    status: "completed",
  });
}
