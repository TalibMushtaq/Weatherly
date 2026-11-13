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
type Worker = typeof import("@/workers/weather-refresh");
type ProviderModule = typeof import("@/lib/providers/open-meteo");

let db: Db;
let schema: Schema;
let worker: Worker;
let openMeteo: ProviderModule;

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
  worker = await import("@/workers/weather-refresh");
});

beforeEach(() => {
  db.delete(schema.refreshRuns).run();
  db.delete(schema.providerSnapshots).run();
  db.delete(schema.weatherCache).run();
  db.delete(schema.locations).run();
  vi.mocked(openMeteo.openMeteoProvider.getWeather).mockReset();

  const now = new Date().toISOString();
  db.insert(schema.locations)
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
    .run();
});

describe("runRefreshWorker", () => {
  it("refreshes due locations and closes the global guard", async () => {
    vi.mocked(openMeteo.openMeteoProvider.getWeather).mockResolvedValue(PROVIDER_WEATHER);

    await worker.runRefreshWorker();

    const cache = db.select().from(schema.weatherCache).all();
    const runs = db.select().from(schema.refreshRuns).all();
    const guard = runs.find((run) => run.locationId === null);

    expect(cache).toHaveLength(1);
    expect(guard?.status).toBe("completed");
    expect(runs.some((run) => run.locationId !== null && run.status === "completed")).toBe(true);
  });

  it("exits when another worker guard is already open", async () => {
    db.insert(schema.refreshRuns)
      .values({ locationId: null, startedAt: new Date().toISOString() })
      .run();

    await worker.runRefreshWorker();

    expect(openMeteo.openMeteoProvider.getWeather).not.toHaveBeenCalled();
    expect(db.select().from(schema.weatherCache).all()).toHaveLength(0);
  });
});
