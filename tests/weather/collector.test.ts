import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { testDb as db, ensureTestDb, resetTestDb } from "@/tests/helpers/test-db";
import * as schema from "@/lib/db/schema";
import * as collector from "@/lib/weather/collector";
import * as openMeteoModule from "@/lib/providers/open-meteo";

vi.mock("@/lib/db/client", async () => {
  const helper = await import("@/tests/helpers/test-db");
  return { db: helper.testDb, pool: helper.testPool };
});

vi.mock("@/lib/providers/open-meteo", () => ({
  openMeteoProvider: { name: "open-meteo", getWeather: vi.fn() },
}));
vi.mock("@/lib/providers/openweather", () => ({
  openWeatherProvider: { name: "openweather", getWeather: vi.fn() },
}));
vi.mock("@/lib/providers/weatherapi", () => ({
  weatherApiProvider: { name: "weatherapi", getWeather: vi.fn() },
}));

let locationId: number;

const PROVIDER_WEATHER = {
  provider: "open-meteo",
  fetchedAt: "2026-08-23T12:00:00.000Z",
  current: {
    temperature: 20,
    feelsLike: 19,
    humidity: 55,
    pressure: 1015,
    visibility: 10,
    precipitationProbability: 25,
    uvIndex: 3,
    windSpeed: 8,
    windDirectionDegrees: 90,
    conditionCode: "clear",
    conditionLabel: "Clear sky",
  },
  daily: [
    {
      date: "2026-08-23",
      temperatureMin: 14,
      temperatureMax: 22,
      precipitationProbability: 10,
      conditionCode: "clear",
      conditionLabel: "Clear sky",
      sunrise: "2026-08-22T21:00:00.000Z",
      sunset: "2026-08-23T09:00:00.000Z",
    },
  ],
};

beforeAll(async () => {
  vi.stubEnv("OPEN_METEO_ENABLED", "true");
  vi.stubEnv("OPENWEATHER_ENABLED", "false");
  vi.stubEnv("WEATHERAPI_ENABLED", "false");
  await ensureTestDb();
});

beforeEach(async () => {
  await resetTestDb();
  vi.mocked(openMeteoModule.openMeteoProvider.getWeather).mockReset();

  const now = new Date().toISOString();
  const [row] = await db
    .insert(schema.locations)
    .values({
      locationKey: "tokyo-jp",
      name: "Tokyo",
      country: "Japan",
      countryCode: "JP",
      latitude: 35.68,
      longitude: 139.69,
      timezone: "Asia/Tokyo",
      isActive: true,
      nextFetchAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  locationId = row.id;
});

describe("refresh", () => {
  it("writes one cache row, schedules the next fetch, and closes the run", async () => {
    vi.mocked(openMeteoModule.openMeteoProvider.getWeather).mockResolvedValue(PROVIDER_WEATHER);

    await collector.refresh("tokyo-jp");

    const cacheRows = await db.select().from(schema.weatherCache);
    const [location] = await db.select().from(schema.locations);
    const runs = await db.select().from(schema.refreshRuns);

    expect(cacheRows).toHaveLength(1);
    expect(cacheRows[0].schemaVersion).toBe(2);
    expect(JSON.parse(cacheRows[0].normalizedData).current.precipitationProbability).toBe(25);
    expect(new Date(cacheRows[0].expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(location.nextFetchAt).not.toBeNull();
    expect(runs[0].status).toBe("completed");
  });

  it("replaces the cache row instead of appending history", async () => {
    vi.mocked(openMeteoModule.openMeteoProvider.getWeather).mockResolvedValue(PROVIDER_WEATHER);

    await collector.refresh("tokyo-jp");
    await collector.refresh("tokyo-jp");

    expect(await db.select().from(schema.weatherCache)).toHaveLength(1);
  });

  it("skips when another process holds the location lock", async () => {
    const now = new Date().toISOString();
    await db.insert(schema.refreshRuns).values({ locationId, startedAt: now });

    await collector.refresh("tokyo-jp");

    expect(openMeteoModule.openMeteoProvider.getWeather).not.toHaveBeenCalled();
    expect(await db.select().from(schema.weatherCache)).toHaveLength(0);
  });

  it("marks the run failed when every provider fails", async () => {
    vi.mocked(openMeteoModule.openMeteoProvider.getWeather).mockRejectedValue(new Error("boom"));

    await collector.refresh("tokyo-jp");

    const runs = await db.select().from(schema.refreshRuns);
    expect(runs[0].status).toBe("failed");
    expect(runs[0].error).toBe("All providers failed");
    expect(await db.select().from(schema.weatherCache)).toHaveLength(0);
  });
});
