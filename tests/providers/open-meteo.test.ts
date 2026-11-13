import { describe, it, expect, vi, afterEach } from "vitest";
import { openMeteoProvider } from "@/lib/providers/open-meteo";

const SAMPLE_RESPONSE = {
  utc_offset_seconds: 32400, // Asia/Tokyo (UTC+9)
  current: {
    time: "2026-08-23T12:00",
    temperature_2m: 19.1,
    relative_humidity_2m: 52,
    apparent_temperature: 18.2,
    precipitation: 0,
    weather_code: 0,
    pressure_msl: 1018,
    wind_speed_10m: 4.8,
    wind_direction_10m: 80,
    uv_index: 4,
  },
  hourly: {
    time: ["2026-08-23T11:00", "2026-08-23T12:00", "2026-08-23T13:00"],
    visibility: [8000, 12000, 15000],
    precipitation_probability: [10, 20, 30],
  },
  daily: {
    time: ["2026-08-23", "2026-08-24", "2026-08-25"],
    temperature_2m_max: [22, 20, 18],
    temperature_2m_min: [14, 12, 10],
    precipitation_probability_max: [0, 70, 85],
    weather_code: [0, 61, 95],
    sunrise: ["2026-08-23T06:12", "2026-08-24T06:13", "2026-08-25T06:14"],
    sunset: ["2026-08-23T16:38", "2026-08-24T16:37", "2026-08-25T16:36"],
  },
};

const MALFORMED_RESPONSES = [
  { current: null, daily: {} },
  {},
  { current: { temperature_2m: "hot" } },
];

describe("openMeteoProvider", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("maps a valid response to ProviderWeather", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SAMPLE_RESPONSE,
    });

    const result = await openMeteoProvider.getWeather(35.68, 139.69);

    expect(result.provider).toBe("open-meteo");
    expect(result.current.temperature).toBe(19.1);
    expect(result.current.feelsLike).toBe(18.2);
    expect(result.current.humidity).toBe(52);
    expect(result.current.pressure).toBe(1018);
    expect(result.current.windSpeed).toBe(4.8);
    expect(result.current.windDirectionDegrees).toBe(80);
    expect(result.current.uvIndex).toBe(4);
    // Hourly values are selected for the current hour, not hardcoded.
    expect(result.current.visibility).toBe(12);
    expect(result.current.precipitationProbability).toBe(20);
    expect(result.current.conditionCode).toBe("clear");
    expect(result.current.conditionLabel).toBe("Clear sky");
    expect(result.daily).toHaveLength(3);
    expect(result.daily[0].temperatureMax).toBe(22);
    expect(result.daily[0].temperatureMin).toBe(14);
    expect(result.daily[1].conditionCode).toBe("rain");
    expect(result.daily[2].conditionCode).toBe("thunderstorm");
    // Local sunrise must be converted with the response's UTC offset, not the
    // server timezone.
    expect(result.daily[0].sunrise).toBe("2026-08-22T21:12:00.000Z");
    expect(result.daily[0].sunset).toBe("2026-08-23T07:38:00.000Z");
    expect(result.fetchedAt).toBeTruthy();
  });

  it("uses the last hourly slot at or before current.time when there is no exact match", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...SAMPLE_RESPONSE,
        current: { ...SAMPLE_RESPONSE.current, time: "2026-08-23T12:35" },
        hourly: {
          ...SAMPLE_RESPONSE.hourly,
          precipitation_probability: [10, 20, 30],
        },
      }),
    });

    const result = await openMeteoProvider.getWeather(35.68, 139.69);

    expect(result.current.precipitationProbability).toBe(20);
  });

  it("throws on malformed response (caught by Promise.allSettled upstream)", async () => {
    for (const bad of MALFORMED_RESPONSES) {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => bad,
      });

      await expect(openMeteoProvider.getWeather(0, 0)).rejects.toThrow();
    }
  });

  it("throws on non-ok HTTP response", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    });

    await expect(openMeteoProvider.getWeather(0, 0)).rejects.toThrow("500");
  });
});
