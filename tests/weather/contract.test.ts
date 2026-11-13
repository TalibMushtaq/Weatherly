import { describe, it, expect } from "vitest";
import { toWeatherResponse } from "@/lib/weather/contract";
import type { NormalizedWeather } from "@/lib/weather/types";

const WEATHER: NormalizedWeather = {
  location: {
    id: 1,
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
    condition: { code: "clear", label: "Clear" },
  },
  daily: [
    {
      date: "2026-08-24",
      temperatureMinC: 18,
      temperatureMaxC: 25,
      precipitationProbability: 10,
      condition: { code: "clear", label: "Clear" },
      sunrise: "2026-08-23T21:06:00.000Z",
      sunset: "2026-08-24T08:42:00.000Z",
      confidence: "high",
    },
  ],
  fetchedAt: "2026-08-23T09:00:00.000Z",
  sources: [{ provider: "open-meteo", fetchedAt: "2026-08-23T09:00:00.000Z", latencyMs: 120 }],
  confidence: "high",
  schemaVersion: 2,
};

describe("toWeatherResponse", () => {
  it("keeps the location metadata the UI needs and exposes the schema version", () => {
    const response = toWeatherResponse(
      { ...WEATHER, cacheStatus: "fresh", cache: { status: "fresh", nextRefreshAt: null } },
      "tokyo-jp"
    );

    expect(response.location).toEqual({
      ...WEATHER.location,
      key: "tokyo-jp",
    });
    expect(response.location.timezone).toBe("Asia/Tokyo");
    expect(response.location.countryCode).toBe("JP");
    expect(response.schemaVersion).toBe(2);
    expect(response.cache).toEqual({ status: "fresh", nextRefreshAt: null });
    expect(response.daily[0].confidence).toBe("high");
  });
});
