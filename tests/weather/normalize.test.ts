import { describe, it, expect } from "vitest";
import { normalizeWeather } from "@/lib/weather/normalize";
import type { ProviderWeather } from "@/lib/providers/types";

const LOCATION = {
  id: 1,
  name: "Tokyo",
  country: "Japan",
  countryCode: "JP",
  latitude: 35.68,
  longitude: 139.69,
  timezone: "Asia/Tokyo",
};

const SAMPLE_PROVIDER: ProviderWeather = {
  provider: "open-meteo",
  fetchedAt: "2026-08-23T12:00:00.000Z",
  current: {
    temperature: 19.1,
    feelsLike: 18.2,
    humidity: 52,
    pressure: 1018,
    visibility: 10,
    precipitationProbability: 0,
    uvIndex: 4,
    windSpeed: 4.8,
    windDirectionDegrees: 80,
    conditionCode: "clear",
    conditionLabel: "Clear sky",
  },
  daily: [
    {
      date: "2026-08-23",
      temperatureMax: 22,
      temperatureMin: 14,
      precipitationProbability: 0,
      conditionCode: "clear",
      conditionLabel: "Clear sky",
      sunrise: "2026-08-23T06:12:00+09:00",
      sunset: "2026-08-23T16:38:00+09:00",
    },
    {
      date: "2026-08-24",
      temperatureMax: 20,
      temperatureMin: 12,
      precipitationProbability: 70,
      // Providers emit canonical Musim codes (getCondition output), not raw provider codes
      conditionCode: "rain",
      conditionLabel: "Slight rain",
      sunrise: "2026-08-24T06:13:00+09:00",
      sunset: "2026-08-24T16:37:00+09:00",
    },
  ],
};

describe("normalizeWeather", () => {
  it("converts temperature and preserves values", () => {
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.current.temperatureC).toBe(19.1);
    expect(result.current.feelsLikeC).toBe(18.2);
  });

  it("preserves humidity and pressure", () => {
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.current.humidity).toBe(52);
    expect(result.current.pressureHpa).toBe(1018);
  });

  it("preserves visibility in km", () => {
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.current.visibilityKm).toBe(10);
  });

  it("preserves wind speed and derives direction label", () => {
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.current.wind.speedKmh).toBe(4.8);
    expect(result.current.wind.directionDegrees).toBe(80);
    expect(result.current.wind.directionLabel).toBe("E");
  });

  it("passes provider conditions through without re-mapping", () => {
    // Regression: normalize used to re-run canonical codes through Number()+getCondition,
    // turning every non-numeric code (e.g. "partly_cloudy") into the clear fallback
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.current.condition.code).toBe("clear");
    expect(result.current.condition.label).toBe("Clear sky");
    expect(result.daily[0].condition.code).toBe("clear");
    expect(result.daily[1].condition.code).toBe("rain");

    const cloudy = normalizeWeather(
      { ...SAMPLE_PROVIDER, current: { ...SAMPLE_PROVIDER.current, conditionCode: "partly_cloudy", conditionLabel: "Partly cloudy" } },
      LOCATION,
      120
    );
    expect(cloudy.current.condition.code).toBe("partly_cloudy");
    expect(cloudy.current.condition.label).toBe("Partly cloudy");
  });

  it("normalizes daily forecast", () => {
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.daily).toHaveLength(2);
    expect(result.daily[0].temperatureMaxC).toBe(22);
    expect(result.daily[0].temperatureMinC).toBe(14);
    expect(result.daily[0].condition.code).toBe("clear");
    expect(result.daily[1].condition.code).toBe("rain");
    expect(result.daily[1].precipitationProbability).toBe(70);
  });

  it("preserves missing provider fields as null instead of zero", () => {
    const result = normalizeWeather(
      {
        ...SAMPLE_PROVIDER,
        current: {
          ...SAMPLE_PROVIDER.current,
          visibility: null,
          precipitationProbability: null,
          uvIndex: null,
        },
      },
      LOCATION,
      120
    );
    expect(result.current.visibilityKm).toBeNull();
    expect(result.current.precipitationProbability).toBeNull();
    expect(result.current.uvIndex).toBeNull();
  });

  it("sets schemaVersion", () => {
    const result = normalizeWeather(SAMPLE_PROVIDER, LOCATION, 120);
    expect(result.schemaVersion).toBe(2);
  });

  it("derives wind direction labels for cardinal directions", () => {
    const testCases = [
      { deg: 0, label: "N" },
      { deg: 45, label: "NE" },
      { deg: 90, label: "E" },
      { deg: 135, label: "SE" },
      { deg: 180, label: "S" },
      { deg: 225, label: "SW" },
      { deg: 270, label: "W" },
      { deg: 315, label: "NW" },
      { deg: 360, label: "N" },
    ];

    for (const { deg, label } of testCases) {
      const provider: ProviderWeather = {
        ...SAMPLE_PROVIDER,
        current: { ...SAMPLE_PROVIDER.current, windDirectionDegrees: deg },
      };
      const result = normalizeWeather(provider, LOCATION, 120);
      expect(result.current.wind.directionLabel).toBe(label);
    }
  });
});
