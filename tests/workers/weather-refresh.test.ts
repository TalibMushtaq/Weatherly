import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { testDb as db, ensureTestDb, resetTestDb } from "@/tests/helpers/test-db";
import * as schema from "@/lib/db/schema";
import * as worker from "@/workers/weather-refresh";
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

const PROVIDER_WEATHER = {
  provider: "open-meteo",
  fetchedAt: "2026-11-13T00:00:00.000Z",
  current: {
    temperature: 20,
    feelsLike: 19,
    humidity: 55,
    pressure: 1015,
    visibility: 10,
    precipitationProbability: 10,
    uvIndex: 3,
    windSpeed: 8,
    windDirectionDegrees: 90,
    conditionCode: "clear",
    conditionLabel: "Clear",
  },
  daily: [
    {
      date: "2026-11-13",
      temperatureMin: 14,
      temperatureMax: 22,
      precipitationProbability: 10,
      conditionCode: "clear",
      conditionLabel: "Clear",
      sunrise: "2026-11-12T21:00:00.000Z",
      sunset: "2026-11-13T09:00:00.000Z",
    },
  ],
};

beforeAll(async () => {
  await ensureTestDb();
});

beforeEach(async () => {
  await resetTestDb();
  vi.mocked(openMeteoModule.openMeteoProvider.getWeather).mockReset();

  const now = new Date().toISOString();
  await db.insert(schema.locations).values({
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
  });
});

describe("runRefreshWorker", () => {
  it("refreshes due locations and closes the global guard", async () => {
    vi.mocked(openMeteoModule.openMeteoProvider.getWeather).mockResolvedValue(PROVIDER_WEATHER);

    await worker.runRefreshWorker();

    const cache = await db.select().from(schema.weatherCache);
    const runs = await db.select().from(schema.refreshRuns);
    const guard = runs.find((run) => run.locationId === null);

    expect(cache).toHaveLength(1);
    expect(guard?.status).toBe("completed");
    expect(runs.some((run) => run.locationId !== null && run.status === "completed")).toBe(true);
  });

  it("exits when another worker guard is already open", async () => {
    await db
      .insert(schema.refreshRuns)
      .values({ locationId: null, startedAt: new Date().toISOString() });

    await worker.runRefreshWorker();

    expect(openMeteoModule.openMeteoProvider.getWeather).not.toHaveBeenCalled();
    expect(await db.select().from(schema.weatherCache)).toHaveLength(0);
  });
});
