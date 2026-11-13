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
  acquireRefreshRun,
  completeRefreshRun,
  insertProviderSnapshot,
} from "@/lib/db/queries";
import { getConfig } from "@/lib/config/env";
import { logger } from "@/lib/log/logger";
import { redactSecrets } from "@/lib/log/redact";
import { CURRENT_SCHEMA_VERSION } from "./types";

function getEnabledProviders(): WeatherProvider[] {
  const config = getConfig();
  const providers: WeatherProvider[] = [];
  if (config.openMeteoEnabled) providers.push(openMeteoProvider);
  if (config.openweatherEnabled && process.env.OPENWEATHER_API_KEY) providers.push(openWeatherProvider);
  if (config.weatherApiEnabled && process.env.WEATHERAPI_API_KEY) providers.push(weatherApiProvider);
  return providers;
}

function nextFetchAt(): string {
  const { refreshIntervalHours, refreshJitterMinutes } = getConfig();
  const jitterMs = Math.floor(Math.random() * refreshJitterMinutes * 60 * 1000);
  const ms = refreshIntervalHours * 60 * 60 * 1000 + jitterMs;
  return new Date(Date.now() + ms).toISOString();
}

export async function refresh(locationKey: string): Promise<void> {
  const [location] = await db
    .select()
    .from(locations)
    .where(eq(locations.locationKey, locationKey))
    .limit(1);

  if (!location) {
    throw new Error(`Location not found: ${locationKey}`);
  }

  // Cross-process guard: the web process and the scheduled worker can both
  // decide to refresh the same location at the same time.
  const run = await acquireRefreshRun(location.id);
  if (!run) {
    logger.info("weather.refresh.skip", { location: locationKey, reason: "already_running" });
    return;
  }

  let providersAttempted = 0;
  let providersSucceeded = 0;

  try {
    const providers = getEnabledProviders();
    providersAttempted = providers.length;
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
      if (result.status !== "fulfilled") {
        // Provider calls catch their own errors, so this only protects against
        // an unexpected rejection in the wrapper itself.
        logger.warn("weather.provider.failed", {
          location: locationKey,
          provider: "unknown",
          error: redactSecrets(String(result.reason)),
        });
        continue;
      }

      const settled = result.value;
      await insertProviderSnapshot({
        locationId: location.id,
        provider: settled.provider,
        success: settled.success,
        errorMessage: settled.success ? null : redactSecrets(settled.error),
        latencyMs: settled.latencyMs,
        rawData: settled.success ? JSON.stringify(settled.data) : null,
        fetchedAt: new Date().toISOString(),
      });

      // Operator-facing refresh trace; consumed by the scheduled worker's run output
      logger.info("weather.provider", {
        location: locationKey,
        provider: settled.provider,
        success: settled.success,
        latencyMs: settled.latencyMs,
        ...(settled.success ? {} : { error: redactSecrets(settled.error) }),
      });

      if (settled.success) {
        successes.push({ provider: settled.provider, data: settled.data, latencyMs: settled.latencyMs });
      }
    }

    providersSucceeded = successes.length;

    if (successes.length === 0) {
      await completeRefreshRun(run.id, {
        completedAt: new Date().toISOString(),
        providersAttempted,
        providersSucceeded: 0,
        status: "failed",
        error: "All providers failed",
      });
      return;
    }

    const partials = successes.map((s) => normalizeWeather(s.data, locationRow, s.latencyMs));
    const merged = mergeWeather(partials);

    logger.info("weather.merge", {
      location: locationKey,
      confidence: merged.confidence,
      providers: successes.length,
    });

    merged.sources = successes.map((s) => ({
      provider: s.provider,
      fetchedAt: s.data.fetchedAt,
      latencyMs: s.latencyMs,
    }));

    const now = new Date().toISOString();
    const expires = nextFetchAt();

    // Cache payload and location scheduling must move together: a crash between
    // them would leave fresh data that the worker thinks is already due.
    await db.transaction(async (tx) => {
      await tx.insert(weatherCache)
        .values({
          locationId: location.id,
          normalizedData: JSON.stringify(merged),
          schemaVersion: CURRENT_SCHEMA_VERSION,
          fetchedAt: now,
          expiresAt: expires,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: weatherCache.locationId,
          set: {
            normalizedData: JSON.stringify(merged),
            schemaVersion: CURRENT_SCHEMA_VERSION,
            fetchedAt: now,
            expiresAt: expires,
            updatedAt: now,
          },
        });

      await tx.update(locations)
        .set({
          isActive: true,
          lastFetchedAt: now,
          nextFetchAt: expires,
          updatedAt: now,
        })
        .where(eq(locations.id, location.id));
    });

    logger.info("weather.cache.updated", { location: locationKey, expiresAt: expires });

    await completeRefreshRun(run.id, {
      completedAt: new Date().toISOString(),
      providersAttempted,
      providersSucceeded,
      status: "completed",
    });
  } catch (err) {
    // Always close the run row; otherwise the partial unique index blocks the
    // next attempt until the stale-lock reaper runs.
    await completeRefreshRun(run.id, {
      completedAt: new Date().toISOString(),
      providersAttempted,
      providersSucceeded,
      status: "failed",
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
