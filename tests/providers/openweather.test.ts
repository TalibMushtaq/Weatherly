import { describe, it, expect, vi, afterEach } from "vitest";
import { openWeatherProvider } from "@/lib/providers/openweather";

const SAMPLE_CURRENT = {
  main: { temp: 19.2, feels_like: 18.5, humidity: 48, pressure: 1017 },
  visibility: 10000,
  wind: { speed: 1.5, deg: 90 },
  weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01d" }],
  dt: 1724395200,
  name: "Tokyo",
};

const SAMPLE_FORECAST = {
  list: [
    { dt: 1724395200, main: { temp_min: 14, temp_max: 22 }, pop: 0, weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01d" }] },
    { dt: 1724406000, main: { temp_min: 15, temp_max: 21 }, pop: 0, weather: [{ id: 801, main: "Clouds", description: "few clouds", icon: "02d" }] },
    { dt: 1724416800, main: { temp_min: 13, temp_max: 20 }, pop: 0.1, weather: [{ id: 802, main: "Clouds", description: "scattered clouds", icon: "03d" }] },
    { dt: 1724427600, main: { temp_min: 12, temp_max: 19 }, pop: 0, weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01n" }] },
    { dt: 1724438400, main: { temp_min: 11, temp_max: 18 }, pop: 0, weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01n" }] },
    { dt: 1724449200, main: { temp_min: 10, temp_max: 17 }, pop: 0, weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01n" }] },
    { dt: 1724460000, main: { temp_min: 10, temp_max: 16 }, pop: 0, weather: [{ id: 800, main: "Clear", description: "clear sky", icon: "01n" }] },
    { dt: 1724470800, main: { temp_min: 12, temp_max: 20 }, pop: 0.7, weather: [{ id: 500, main: "Rain", description: "light rain", icon: "10d" }] },
    { dt: 1724481600, main: { temp_min: 13, temp_max: 21 }, pop: 0.8, weather: [{ id: 501, main: "Rain", description: "moderate rain", icon: "10d" }] },
    { dt: 1724492400, main: { temp_min: 14, temp_max: 22 }, pop: 0.3, weather: [{ id: 802, main: "Clouds", description: "scattered clouds", icon: "03d" }] },
  ],
};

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
    expect(result.daily.length).toBeGreaterThanOrEqual(1);
    expect(result.fetchedAt).toBeTruthy();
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
