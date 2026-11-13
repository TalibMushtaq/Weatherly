import { describe, it, expect, vi, afterEach } from "vitest";
import { weatherApiProvider } from "@/lib/providers/weatherapi";

const SAMPLE_RESPONSE = {
  location: {
    tz_id: "Asia/Tokyo",
  },
  current: {
    temp_c: 19.0,
    feelslike_c: 18.0,
    humidity: 50,
    pressure_mb: 1018,
    vis_km: 10,
    wind_kph: 5.0,
    wind_degree: 90,
    uv: 4,
    last_updated: "2026-08-23 12:00",
    condition: { text: "Clear", icon: "//cdn.weatherapi.com/weather/64x64/day/113.png", code: 1000 },
  },
  forecast: {
    forecastday: [
      {
        date: "2026-08-23",
        day: {
          maxtemp_c: 22,
          mintemp_c: 14,
          daily_chance_of_rain: 0,
          condition: { text: "Clear", icon: "//cdn.weatherapi.com/weather/64x64/day/113.png", code: 1000 },
        },
        hour: [{ time: "2026-08-23 12:00", chance_of_rain: 25 }],
        astro: { sunrise: "06:12 AM", sunset: "04:38 PM" },
      },
      {
        date: "2026-08-24",
        day: {
          maxtemp_c: 20,
          mintemp_c: 12,
          daily_chance_of_rain: 70,
          condition: { text: "Light rain", icon: "//cdn.weatherapi.com/weather/64x64/day/296.png", code: 1183 },
        },
        astro: { sunrise: "06:13 AM", sunset: "04:37 PM" },
      },
      {
        date: "2026-08-25",
        day: {
          maxtemp_c: 18,
          mintemp_c: 10,
          daily_chance_of_rain: 85,
          condition: { text: "Thunderstorm", icon: "//cdn.weatherapi.com/weather/64x64/day/200.png", code: 1087 },
        },
        astro: { sunrise: "06:14 AM", sunset: "04:36 PM" },
      },
    ],
  },
};

describe("weatherApiProvider", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.WEATHERAPI_API_KEY;
  });

  it("maps valid response to ProviderWeather", async () => {
    process.env.WEATHERAPI_API_KEY = "test-key";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SAMPLE_RESPONSE,
    });

    const result = await weatherApiProvider.getWeather(35.68, 139.69);

    expect(result.provider).toBe("weatherapi");
    expect(result.current.temperature).toBe(19.0);
    expect(result.current.feelsLike).toBe(18.0);
    expect(result.current.humidity).toBe(50);
    expect(result.current.pressure).toBe(1018);
    expect(result.current.visibility).toBe(10);
    expect(result.current.windSpeed).toBe(5.0);
    expect(result.current.windDirectionDegrees).toBe(90);
    expect(result.current.uvIndex).toBe(4);
    // Current probability comes from the hourly slot matching last_updated.
    expect(result.current.precipitationProbability).toBe(25);
    expect(result.current.conditionCode).toBe("clear");
    expect(result.daily).toHaveLength(3);
    expect(result.daily[0].temperatureMax).toBe(22);
    // sunrise/sunset should now be ISO-8601 UTC (B4 fix) — not the raw "06:12 AM" string
    expect(result.daily[0].sunrise).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/);
    expect(result.daily[1].conditionCode).toBe("rain");
    expect(result.daily[2].conditionCode).toBe("thunderstorm");
    expect(result.fetchedAt).toBeTruthy();
  });

  it("throws when API key is missing", async () => {
    delete process.env.WEATHERAPI_API_KEY;
    await expect(weatherApiProvider.getWeather(0, 0)).rejects.toThrow("WEATHERAPI_API_KEY");
  });

  it("throws on malformed response", async () => {
    process.env.WEATHERAPI_API_KEY = "test-key";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ garbage: true }),
    });

    await expect(weatherApiProvider.getWeather(0, 0)).rejects.toThrow();
  });

  it("throws on non-ok HTTP response", async () => {
    process.env.WEATHERAPI_API_KEY = "test-key";
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401 });

    await expect(weatherApiProvider.getWeather(0, 0)).rejects.toThrow("401");
  });
});
