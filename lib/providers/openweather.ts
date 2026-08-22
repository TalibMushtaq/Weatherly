import { z } from "zod";
import type { WeatherProvider, ProviderWeather } from "./types";
import { getCondition } from "@/lib/weather/conditions";

const PROVIDER_TIMEOUT_MS = Number(process.env.PROVIDER_TIMEOUT_MS) || 8000;

// Free tier: 5-day / 3-hour forecast only. One Call 3.0 (paid) required for 8-day daily.
// On free tier we get 40 entries (every 3h for 5 days), aggregated into ~5 daily rows.
const FORECAST_DAY_COVERAGE = 5;

const OWConditionSchema = z.object({
  id: z.number(),
  main: z.string(),
  description: z.string(),
  icon: z.string(),
});

const CurrentResponseSchema = z.object({
  main: z.object({
    temp: z.number(),
    feels_like: z.number(),
    humidity: z.number(),
    pressure: z.number(),
  }),
  visibility: z.number().optional(),
  wind: z.object({
    speed: z.number(),
    deg: z.number(),
  }),
  weather: z.array(OWConditionSchema),
  dt: z.number(),
  name: z.string(),
});

const ForecastItemSchema = z.object({
  dt: z.number(),
  main: z.object({
    temp_min: z.number(),
    temp_max: z.number(),
  }),
  pop: z.number(),
  weather: z.array(OWConditionSchema),
});

const ForecastResponseSchema = z.object({
  list: z.array(ForecastItemSchema),
});

function mapCondition(owCode: number): { code: string; label: string } {
  return getCondition("openweather", owCode);
}

function toUtcIso(epochSec: number): string {
  return new Date(epochSec * 1000).toISOString();
}

function dateKey(epochSec: number): string {
  return new Date(epochSec * 1000).toISOString().slice(0, 10);
}

function aggregateDaily(
  items: z.infer<typeof ForecastItemSchema>[]
): ProviderWeather["daily"] {
  const byDay = new Map<string, z.infer<typeof ForecastItemSchema>[]>();

  for (const item of items) {
    const key = dateKey(item.dt);
    const existing = byDay.get(key);
    if (existing) {
      existing.push(item);
    } else {
      byDay.set(key, [item]);
    }
  }

  const daily: ProviderWeather["daily"] = [];
  for (const [date, dayItems] of byDay) {
    const temps = dayItems.flatMap((i) => [i.main.temp_min, i.main.temp_max]);
    const maxPop = Math.max(...dayItems.map((i) => i.pop));
    const midIndex = Math.floor(dayItems.length / 2);
    const midCondition = mapCondition(dayItems[midIndex].weather[0]?.id ?? 800);

    daily.push({
      date,
      temperatureMin: Math.min(...temps),
      temperatureMax: Math.max(...temps),
      precipitationProbability: Math.round(maxPop * 100),
      conditionCode: midCondition.code,
      conditionLabel: midCondition.label,
      sunrise: "",
      sunset: "",
    });
  }

  return daily.sort((a, b) => a.date.localeCompare(b.date));
}

export const openWeatherProvider: WeatherProvider = {
  name: "openweather",

  async getWeather(latitude: number, longitude: number): Promise<ProviderWeather> {
    const apiKey = process.env.OPENWEATHER_API_KEY ?? "";
    if (!apiKey) {
      throw new Error("OPENWEATHER_API_KEY not configured");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

    try {
      const [currentRes, forecastRes] = await Promise.all([
        fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric`,
          { signal: controller.signal }
        ),
        fetch(
          `https://api.openweathermap.org/data/2.5/forecast?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric`,
          { signal: controller.signal }
        ),
      ]);

      if (!currentRes.ok) {
        throw new Error(`OpenWeather current error: ${currentRes.status}`);
      }
      if (!forecastRes.ok) {
        throw new Error(`OpenWeather forecast error: ${forecastRes.status}`);
      }

      const currentRaw = await currentRes.json();
      const forecastRaw = await forecastRes.json();

      const current = CurrentResponseSchema.parse(currentRaw);
      const forecast = ForecastResponseSchema.parse(forecastRaw);

      const condition = mapCondition(current.weather[0]?.id ?? 800);
      const now = new Date().toISOString();

      const daily = aggregateDaily(forecast.list);

      return {
        provider: "openweather",
        fetchedAt: now,
        current: {
          temperature: current.main.temp,
          feelsLike: current.main.feels_like,
          humidity: current.main.humidity,
          pressure: current.main.pressure,
          visibility: (current.visibility ?? 10000) / 1000,
          precipitationProbability: 0,
          uvIndex: 0,
          windSpeed: current.wind.speed * 3.6,
          windDirectionDegrees: current.wind.deg,
          conditionCode: condition.code,
          conditionLabel: condition.label,
        },
        daily,
      };
    } finally {
      clearTimeout(timeout);
    }
  },
};
