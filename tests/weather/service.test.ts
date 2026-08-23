import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getWeather, getSourceData } from "@/lib/weather/service";
import { getWeatherWithStatus } from "@/lib/cache/service";
import * as queries from "@/lib/db/queries";
import { activateLocation } from "@/lib/locations/service";
import * as collector from "@/lib/weather/collector";
import { db } from "@/lib/db/client";

vi.mock("@/lib/cache/service", () => ({
  getWeatherWithStatus: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  getLocationByKey: vi.fn(),
  getLatestWeatherCache: vi.fn(),
}));

vi.mock("@/lib/locations/service", () => ({
  activateLocation: vi.fn(),
}));

vi.mock("@/lib/weather/collector", () => ({
  refresh: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  db: {
    select: vi.fn(),
  },
}));

function mockSnapshotQuery(rows: any[]) {
  const chain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    all: vi.fn(() => rows),
  };
  vi.mocked(db.select).mockReturnValue(chain as any);
}

describe("weather service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const mockLocationRow = {
    id: 7,
    locationKey: "tokyo-jp",
    name: "Tokyo",
    country: "Japan",
    countryCode: "JP",
    nextFetchAt: "2026-08-24T00:00:00.000Z",
  };

  const mockWeather = {
    location: {
      id: 7,
      name: "Tokyo",
      country: "Japan",
      countryCode: "JP",
      latitude: 35.6895,
      longitude: 139.6917,
      timezone: "Asia/Tokyo",
    },
    current: {
      temperatureC: 21.5,
      feelsLikeC: 22,
      humidity: 60,
      pressureHpa: 1014,
      visibilityKm: 10,
      precipitationProbability: 20,
      uvIndex: 5,
      wind: { speedKmh: 12.3, directionDegrees: 180, directionLabel: "S" },
      condition: { code: "clear", label: "Clear sky" },
    },
    daily: [],
    fetchedAt: "2026-08-23T09:00:00.000Z",
    sources: [{ provider: "open-meteo", fetchedAt: "2026-08-23T09:00:00.000Z", latencyMs: 120 }],
    confidence: "high",
    schemaVersion: 1,
  };

  describe("getWeather", () => {
    it("attaches cache block with nextRefreshAt from the location row", async () => {
      vi.mocked(getWeatherWithStatus).mockResolvedValue({
        weather: mockWeather as any,
        cacheStatus: "stale",
      });
      vi.mocked(queries.getLocationByKey).mockReturnValue(mockLocationRow as any);

      const result = await getWeather("tokyo-jp");

      expect(result.current).toEqual(mockWeather.current);
      expect(result.fetchedAt).toBe(mockWeather.fetchedAt);
      expect(result.cacheStatus).toBe("stale");
      expect(result.cache).toEqual({ status: "stale", nextRefreshAt: "2026-08-24T00:00:00.000Z" });
    });

    it("uses null nextRefreshAt when the location row has none", async () => {
      vi.mocked(getWeatherWithStatus).mockResolvedValue({
        weather: mockWeather as any,
        cacheStatus: "fresh",
      });
      vi.mocked(queries.getLocationByKey).mockReturnValue({ ...mockLocationRow, nextFetchAt: null } as any);

      const result = await getWeather("tokyo-jp");

      expect(result.cache).toEqual({ status: "fresh", nextRefreshAt: null });
    });

    it("does NOT call activateLocation (routes own activation)", async () => {
      vi.mocked(getWeatherWithStatus).mockResolvedValue({
        weather: mockWeather as any,
        cacheStatus: "fresh",
      });
      vi.mocked(queries.getLocationByKey).mockReturnValue(mockLocationRow as any);

      await getWeather("tokyo-jp");

      expect(activateLocation).not.toHaveBeenCalled();
    });

    it("reads the location row after getWeatherWithStatus so cold-start next_fetch_at is visible", async () => {
      const order: string[] = [];
      vi.mocked(getWeatherWithStatus).mockImplementation(async () => {
        order.push("cache");
        return { weather: mockWeather as any, cacheStatus: "fresh" };
      });
      vi.mocked(queries.getLocationByKey).mockImplementation(() => {
        order.push("location");
        return mockLocationRow as any;
      });

      await getWeather("tokyo-jp");

      expect(order).toEqual(["cache", "location"]);
    });
  });

  describe("getSourceData", () => {
    const newerRawData = JSON.stringify({
      current: {
        temperature: 21.5,
        feelsLike: 22,
        humidity: 60,
        pressure: 1014,
        visibility: 10,
        precipitationProbability: 20,
        uvIndex: 5,
        windSpeed: 12.3,
        windDirectionDegrees: 180,
        conditionCode: "clear",
        conditionLabel: "Clear sky",
      },
    });

    const newerOpenMeteoSnapshot = {
      provider: "open-meteo",
      success: true,
      latencyMs: 120,
      errorMessage: null,
      rawData: newerRawData,
      fetchedAt: "2026-08-23T09:00:00.000Z",
    };

    const olderOpenMeteoSnapshot = {
      provider: "open-meteo",
      success: true,
      latencyMs: 340,
      errorMessage: null,
      rawData: JSON.stringify({
        current: {
          temperature: 18,
          feelsLike: 17,
          humidity: 70,
          pressure: 1000,
          visibility: 8,
          precipitationProbability: 50,
          uvIndex: 2,
          windSpeed: 30,
          windDirectionDegrees: 10,
          conditionCode: "cloudy",
          conditionLabel: "Cloudy",
        },
      }),
      fetchedAt: "2026-08-23T03:00:00.000Z",
    };

    const openWeatherFailureSnapshot = {
      provider: "openweather",
      success: false,
      latencyMs: 50,
      errorMessage: "OpenWeather current error: 401 at https://api.openweathermap.org/data/2.5/weather?appid=sk-test-secret-123",
      rawData: null,
      fetchedAt: "2026-08-23T09:00:00.000Z",
    };

    it("dedupes same-provider snapshots keeping newest, renames rawValues, returns merged values", () => {
      vi.mocked(queries.getLocationByKey).mockReturnValue(mockLocationRow as any);
      vi.mocked(queries.getLatestWeatherCache).mockReturnValue({
        normalizedData: JSON.stringify(mockWeather),
        fetchedAt: "2026-08-23T09:00:00.000Z",
      } as any);
      mockSnapshotQuery([newerOpenMeteoSnapshot, olderOpenMeteoSnapshot, openWeatherFailureSnapshot]);

      const result = getSourceData("tokyo-jp");

      expect(result).not.toBeNull();
      expect(result!.locationKey).toBe("tokyo-jp");
      expect(result!.fetchedAt).toBe("2026-08-23T09:00:00.000Z");
      expect(result!.nextRefreshAt).toBe("2026-08-24T00:00:00.000Z");
      expect(result!.mergedValues).toEqual(mockWeather.current);

      expect(result!.providers).toHaveLength(2);

      const openMeteo = result!.providers.find((p) => p.name === "open-meteo")!;
      expect(openMeteo.success).toBe(true);
      // Newest snapshot wins over the older one
      expect(openMeteo.latencyMs).toBe(120);
      expect(openMeteo.rawValues).toEqual({
        temperatureC: 21.5,
        humidity: 60,
        pressureHpa: 1014,
        windSpeedKmh: 12.3,
        uvIndex: 5,
      });

      expect(result!.mergeStrategies.temperature).toBe("median");
      expect(result!.mergeStrategies.windDirection).toBe("circular-mean");
    });

    it("redacts API keys embedded in provider error messages", () => {
      vi.stubEnv("OPENWEATHER_API_KEY", "sk-test-secret-123");
      vi.mocked(queries.getLocationByKey).mockReturnValue(mockLocationRow as any);
      vi.mocked(queries.getLatestWeatherCache).mockReturnValue({
        normalizedData: JSON.stringify(mockWeather),
        fetchedAt: "2026-08-23T09:00:00.000Z",
      } as any);
      mockSnapshotQuery([openWeatherFailureSnapshot]);

      const result = getSourceData("tokyo-jp")!;

      expect(result.providers[0].errorMessage).not.toContain("sk-test-secret-123");
      expect(result.providers[0].errorMessage).toContain("[REDACTED]");
    });

    it("returns null when the location is unknown", () => {
      vi.mocked(queries.getLocationByKey).mockReturnValue(undefined);

      expect(getSourceData("nowhere-xx")).toBeNull();
    });

    it("returns null when no cached weather row exists", () => {
      vi.mocked(queries.getLocationByKey).mockReturnValue(mockLocationRow as any);
      vi.mocked(queries.getLatestWeatherCache).mockReturnValue(undefined);

      expect(getSourceData("tokyo-jp")).toBeNull();
    });

    it("omits rawValues when rawData does not parse", () => {
      vi.mocked(queries.getLocationByKey).mockReturnValue(mockLocationRow as any);
      vi.mocked(queries.getLatestWeatherCache).mockReturnValue({
        normalizedData: JSON.stringify(mockWeather),
        fetchedAt: "2026-08-23T09:00:00.000Z",
      } as any);
      mockSnapshotQuery([{ ...newerOpenMeteoSnapshot, rawData: "{not-json" }]);

      const result = getSourceData("tokyo-jp")!;

      expect(result.providers[0].rawValues).toBeUndefined();
    });
  });

  describe("requestRefresh", () => {
    it("wraps the collector refresh", async () => {
      const { requestRefresh } = await import("@/lib/weather/service");
      vi.mocked(collector.refresh).mockResolvedValue();

      await requestRefresh("tokyo-jp");

      expect(collector.refresh).toHaveBeenCalledWith("tokyo-jp");
    });
  });
});
