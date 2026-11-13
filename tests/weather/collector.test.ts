import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

vi.mock("@/lib/providers/open-meteo", () => ({
  openMeteoProvider: { name: "open-meteo", getWeather: vi.fn() },
}));
vi.mock("@/lib/providers/openweather", () => ({
  openWeatherProvider: { name: "openweather", getWeather: vi.fn() },
}));
vi.mock("@/lib/providers/weatherapi", () => ({
  weatherApiProvider: { name: "weatherapi", getWeather: vi.fn() },
}));

type Db = typeof import("@/lib/db/client")["db"];
type Schema = typeof import("@/lib/db/schema");
type Collector = typeof import("@/lib/weather/collector");
type ProviderModule = typeof import("@/lib/providers/open-meteo");

let db: Db;
let schema: Schema;
let collector: Collector;
let openMeteo: ProviderModule;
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
  vi.stubEnv("DATABASE_URL", ":memory:");
  vi.stubEnv("OPEN_METEO_ENABLED", "true");
  vi.stubEnv("OPENWEATHER_ENABLED", "false");
  vi.stubEnv("WEATHERAPI_ENABLED", "false");
  vi.resetModules();

  const client = await import("@/lib/db/client");
  schema = await import("@/lib/db/schema");
  migrate(client.db, { migrationsFolder: "drizzle" });
  db = client.db;

  openMeteo = await import("@/lib/providers/open-meteo");
  collector = await import("@/lib/weather/collector");
});

beforeEach(() => {
  db.delete(schema.refreshRuns).run();
  db.delete(schema.providerSnapshots).run();
  db.delete(schema.weatherCache).run();
  db.delete(schema.locations).run();
  vi.mocked(openMeteo.openMeteoProvider.getWeather).mockReset();

  const now = new Date().toISOString();
  locationId = db.insert(schema.locations)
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
    .returning()
    .get().id;
});

describe("refresh", () => {
  it("writes one cache row, schedules the next fetch, and closes the run", async () => {
    vi.mocked(openMeteo.openMeteoProvider.getWeather).mockResolvedValue(PROVIDER_WEATHER);

    await collector.refresh("tokyo-jp");

    const cacheRows = db.select().from(schema.weatherCache).all();
    const location = db.select().from(schema.locations).get()!;
    const runs = db.select().from(schema.refreshRuns).all();

    expect(cacheRows).toHaveLength(1);
    expect(cacheRows[0].schemaVersion).toBe(2);
    expect(JSON.parse(cacheRows[0].normalizedData).current.precipitationProbability).toBe(25);
    expect(new Date(cacheRows[0].expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(location.nextFetchAt).not.toBeNull();
    expect(runs[0].status).toBe("completed");
  });

  it("replaces the cache row instead of appending history", async () => {
    vi.mocked(openMeteo.openMeteoProvider.getWeather).mockResolvedValue(PROVIDER_WEATHER);

    await collector.refresh("tokyo-jp");
    await collector.refresh("tokyo-jp");

    expect(db.select().from(schema.weatherCache).all()).toHaveLength(1);
  });

  it("skips when another process holds the location lock", async () => {
    const now = new Date().toISOString();
    db.insert(schema.refreshRuns)
      .values({ locationId, startedAt: now })
      .run();

    await collector.refresh("tokyo-jp");

    expect(openMeteo.openMeteoProvider.getWeather).not.toHaveBeenCalled();
    expect(db.select().from(schema.weatherCache).all()).toHaveLength(0);
  });

  it("marks the run failed when every provider fails", async () => {
    vi.mocked(openMeteo.openMeteoProvider.getWeather).mockRejectedValue(new Error("boom"));

    await collector.refresh("tokyo-jp");

    const runs = db.select().from(schema.refreshRuns).all();
    expect(runs[0].status).toBe("failed");
    expect(runs[0].error).toBe("All providers failed");
    expect(db.select().from(schema.weatherCache).all()).toHaveLength(0);
  });
});
