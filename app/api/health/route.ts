import { NextResponse } from "next/server";
import { getHealthSnapshot, getRefreshRunSummary } from "@/lib/db/queries";
import { getConfig } from "@/lib/config/env";
import { logger } from "@/lib/log/logger";
import { weatherMemoryCache } from "@/lib/cache/memory";

// Health must observe the live database and last run, never a build-time snapshot.
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();

  try {
    const snapshot = await getHealthSnapshot();
    const config = getConfig();
    const lastRun = snapshot.lastRun;
    const refreshSummary = await getRefreshRunSummary(
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    );

    const status = lastRun?.status === "failed" ? "degraded" : "ok";

    return NextResponse.json(
      {
        status,
        database: { status: "ok", migrations: snapshot.migrations },
        locations: {
          total: snapshot.locations,
          active: snapshot.activeLocations,
        },
        lastRefreshRun: lastRun
          ? {
              locationId: lastRun.locationId,
              startedAt: lastRun.startedAt,
              completedAt: lastRun.completedAt,
              status: lastRun.status,
              providersAttempted: lastRun.providersAttempted,
              providersSucceeded: lastRun.providersSucceeded,
            }
          : null,
        refreshRuns: {
          windowHours: 24,
          ...refreshSummary,
        },
        memoryCache: weatherMemoryCache.stats(),
        providers: {
          "open-meteo": config.openMeteoEnabled,
          openweather: config.openweatherEnabled && Boolean(process.env.OPENWEATHER_API_KEY),
          weatherapi: config.weatherApiEnabled && Boolean(process.env.WEATHERAPI_API_KEY),
        },
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    // Do not leak paths or SQL; operators get the log line and a plain 503.
    logger.error("api.health.failed", {}, err);
    return NextResponse.json(
      { status: "error", database: { status: "error" } },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
