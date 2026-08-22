import { z } from "zod";
import type { WeatherProvider, ProviderWeather } from "./types";
import { getCondition } from "@/lib/weather/conditions";

const PROVIDER_TIMEOUT_MS = Number(process.env.PROVIDER_TIMEOUT_MS) || 8000;

const CurrentSchema = z.object({
  time: z.string(),
  temperature_2m: z.number(),
  relative_humidity_2m: z.number(),
  apparent_temperature: z.number(),
  weather_code: z.number(),
  surface_pressure: z.number(),
  wind_speed_10m: z.number(),
  wind_direction_10m: z.number(),
  uv_index: z.number().optional(),
});

const DailySchema = z.object({
  time: z.array(z.string()),
  temperature_2m_max: z.array(z.number()),
  temperature_2m_min: z.array(z.number()),
  precipitation_probability_max: z.array(z.number()),
  weather_code: z.array(z.number()),
  sunrise: z.array(z.string()),
  sunset: z.array(z.string()),
});

const OpenMeteoResponseSchema = z.object({
  current: CurrentSchema,
  daily: DailySchema,
});

function mapCondition(wmoCode: number): { code: string; label: string } {
  return getCondition("open-meteo", wmoCode);
}

function toUtcIso(timezoneLocalIso: string): string {
  const date = new Date(timezoneLocalIso);
  return date.toISOString();
}

export const openMeteoProvider: WeatherProvider = {
  name: "open-meteo",

  async getWeather(latitude: number, longitude: number): Promise<ProviderWeather> {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(latitude));
    url.searchParams.set("longitude", String(longitude));
    url.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,uv_index"
    );
    url.searchParams.set(
      "daily",
      "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset"
    );
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "8");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

    try {
      const response = await fetch(url.toString(), { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Open-Meteo API error: ${response.status}`);
      }

      const raw = await response.json();
      const parsed = OpenMeteoResponseSchema.parse(raw);
      const now = new Date().toISOString();

      const condition = mapCondition(parsed.current.weather_code);

      return {
        provider: "open-meteo",
        fetchedAt: now,
        current: {
          temperature: parsed.current.temperature_2m,
          feelsLike: parsed.current.apparent_temperature,
          humidity: parsed.current.relative_humidity_2m,
          pressure: parsed.current.surface_pressure,
          visibility: 10,
          precipitationProbability: 0, // Open-Meteo does not expose current precipitation probability
          uvIndex: parsed.current.uv_index ?? 0,
          windSpeed: parsed.current.wind_speed_10m,
          windDirectionDegrees: parsed.current.wind_direction_10m,
          conditionCode: condition.code,
          conditionLabel: condition.label,
        },
        daily: parsed.daily.time.map((date, i) => {
          const dailyCondition = mapCondition(parsed.daily.weather_code[i]);
          return {
            date,
            temperatureMax: parsed.daily.temperature_2m_max[i],
            temperatureMin: parsed.daily.temperature_2m_min[i],
            precipitationProbability: parsed.daily.precipitation_probability_max[i],
            conditionCode: dailyCondition.code,
            conditionLabel: dailyCondition.label,
            sunrise: toUtcIso(parsed.daily.sunrise[i]),
            sunset: toUtcIso(parsed.daily.sunset[i]),
          };
        }),
      };
    } finally {
      clearTimeout(timeout);
    }
  },
};
