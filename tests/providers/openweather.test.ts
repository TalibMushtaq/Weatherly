import { describe, it, expect, vi, afterEach } from "vitest";
import { openWeatherProvider } from "@/lib/providers/openweather";

const NOW_SEC = Math.floor(Date.now() / 1000);
const TOKYO_OFFSET_SEC = 32400;

const SAMPLE_CURRENT = {
  main: { temp: 19.2, feels_like: 18.5, humidity: 48, pressure: 1017 },
  visibility: 10000,
  wind: { speed: 1.5, deg: 90 },
  weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01d" }],
  dt: NOW_SEC,
  name: "Tokyo",
};

const SAMPLE_FORECAST = {
  city: {
    timezone: TOKYO_OFFSET_SEC,
    sunrise: NOW_SEC,
    sunset: NOW_SEC + 43_200,
  },
  list: [
    // Stale UTC item from three days ago; must not leak into the daily merge.
    { dt: NOW_SEC - 3 * 86_400, main: { temp_min: 1, temp_max: 2 }, pop: 0.9, weather: [{ id: 500, main: "Rain", description: "rain", icon: "10d" }] },
    { dt: NOW_SEC, main: { temp_min: 14, temp_max: 22 }, pop: 0.2, weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01d" }] },
    { dt: NOW_SEC + 10_800, main: { temp_min: 15, temp_max: 21 }, pop: 0.3, weather: [{ id: 801, main: "Clouds", description: "few clouds", icon: "02d" }] },
    { dt: NOW_SEC + 21_600, main: { temp_min: 13, temp_max: 20 }, pop: 0.1, weather: [{ id: 802, main: "Clouds", description: "scattered clouds", icon: "03d" }] },
    { dt: NOW_SEC + 86_400, main: { temp_min: 12, temp_max: 19 }, pop: 0.7, weather: [{ id: 500, main: "Rain", description: "light rain", icon: "10d" }] },
    { dt: NOW_SEC + 97_200, main: { temp_min: 11, temp_max: 18 }, pop: 0.8, weather: [{ id: 501, main: "Rain", description: "moderate rain", icon: "10d" }] },
  ],
};

function localDateKey(epochSec: number, offsetSeconds: number): string {
  return new Date((epochSec + offsetSeconds) * 1000).toISOString().slice(0, 10);
}

describe("openWeatherProvider", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.OPENWEATHER_API_KEY;
  });

  it("maps valid responses to ProviderWeather", async () => {
    process.env.OPENWEATHER_API_KEY = "test-key";

    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/weather")) {
        return Promise.resolve({ ok: true, json: async () => SAMPLE_CURRENT });
      }
      return Promise.resolve({ ok: true, json: async () => SAMPLE_FORECAST });
    });

    const result = await openWeatherProvider.getWeather(35.68, 139.69);

    expect(result.provider).toBe("openweather");
    expect(result.current.temperature).toBe(19.2);
    expect(result.current.feelsLike).toBe(18.5);
    expect(result.current.humidity).toBe(48);
    expect(result.current.pressure).toBe(1017);
    expect(result.current.windSpeed).toBeCloseTo(5.4);
    expect(result.current.conditionCode).toBe("clear");
    expect(result.current.visibility).toBe(10);
    // Free tier has no UV field; null lets the merge ignore it.
    expect(result.current.uvIndex).toBeNull();
    expect(result.current.precipitationProbability).toBe(20);
    expect(result.fetchedAt).toBeTruthy();

    const todayKey = localDateKey(NOW_SEC, TOKYO_OFFSET_SEC);
    expect(result.daily.length).toBeGreaterThanOrEqual(1);
    expect(result.daily[0].date).toBe(todayKey);
    expect(result.daily[0].sunrise).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/);
    // The stale three-day-old item must have been dropped.
    expect(result.daily.some((day) => day.date < todayKey)).toBe(false);
  });

  it("throws when API key is missing", async () => {
    delete process.env.OPENWEATHER_API_KEY;
    await expect(openWeatherProvider.getWeather(0, 0)).rejects.toThrow("OPENWEATHER_API_KEY");
  });

  it("throws on malformed response", async () => {
    process.env.OPENWEATHER_API_KEY = "test-key";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ garbage: true }),
    });

    await expect(openWeatherProvider.getWeather(0, 0)).rejects.toThrow();
  });

  it("throws on non-ok HTTP response", async () => {
    process.env.OPENWEATHER_API_KEY = "test-key";
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401 });

    await expect(openWeatherProvider.getWeather(0, 0)).rejects.toThrow("401");
  });
});
