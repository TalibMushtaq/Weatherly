import { z } from "zod";
import type { WeatherProvider, ProviderWeather } from "./types";
import { getCondition } from "@/lib/weather/conditions";
import { fetchJson } from "./http";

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
  // The free forecast endpoint returns the location's UTC offset and today's
  // astro times under `city`; we need the offset to bucket items into local days.
  city: z
    .object({
      timezone: z.number(),
      sunrise: z.number().optional(),
      sunset: z.number().optional(),
    })
    .optional(),
});

function mapCondition(owCode: number): { code: string; label: string } {
  return getCondition("openweather", owCode);
}

function toUtcIso(epochSec: number): string {
  return new Date(epochSec * 1000).toISOString();
}

// Bucket by the location's local date, not UTC. A 01:00 JST fetch belongs to
// the new local day even though UTC is still on the previous one.
function dateKey(epochSec: number, offsetSeconds: number): string {
  return new Date((epochSec + offsetSeconds) * 1000).toISOString().slice(0, 10);
}

function aggregateDaily(
  items: z.infer<typeof ForecastItemSchema>[],
  offsetSeconds: number,
  sunriseIso: string,
  sunsetIso: string
): ProviderWeather["daily"] {
  const byDay = new Map<string, z.infer<typeof ForecastItemSchema>[]>();
  const todayKey = dateKey(Date.now() / 1000, offsetSeconds);

  for (const item of items) {
    const key = dateKey(item.dt, offsetSeconds);
    // Free-tier lists often start with a partial UTC day; anything before the
    // location's current local date would overwrite today with yesterday.
    if (key < todayKey) continue;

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
      // The free forecast only exposes astro times for the current day.
      sunrise: date === todayKey ? sunriseIso : "",
      sunset: date === todayKey ? sunsetIso : "",
    });
  }

  return daily.sort((a, b) => a.date.localeCompare(b.date));
}

function nearestPrecipitationProbability(
  items: z.infer<typeof ForecastItemSchema>[],
  nowSec: number
): number | null {
  if (items.length === 0) return null;

  let nearest = items[0];
  for (const item of items) {
    if (Math.abs(item.dt - nowSec) < Math.abs(nearest.dt - nowSec)) {
      nearest = item;
    }
  }
  return Math.round(nearest.pop * 100);
}

function roundTo1Decimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export const openWeatherProvider: WeatherProvider = {
  name: "openweather",

  async getWeather(latitude: number, longitude: number): Promise<ProviderWeather> {
    const apiKey = process.env.OPENWEATHER_API_KEY ?? "";
    if (!apiKey) {
      throw new Error("OPENWEATHER_API_KEY not configured");
    }

    const [current, forecast] = await Promise.all([
      fetchJson<unknown>(
        `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric`,
        { provider: "OpenWeather" }
      ).then((raw) => CurrentResponseSchema.parse(raw)),
      fetchJson<unknown>(
        `https://api.openweathermap.org/data/2.5/forecast?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric`,
        { provider: "OpenWeather" }
      ).then((raw) => ForecastResponseSchema.parse(raw)),
    ]);

    const condition = mapCondition(current.weather[0]?.id ?? 800);
    const now = new Date().toISOString();
    const offsetSeconds = forecast.city?.timezone ?? 0;
    const sunriseIso = forecast.city?.sunrise ? toUtcIso(forecast.city.sunrise) : "";
    const sunsetIso = forecast.city?.sunset ? toUtcIso(forecast.city.sunset) : "";

    const daily = aggregateDaily(forecast.list, offsetSeconds, sunriseIso, sunsetIso);

    return {
      provider: "openweather",
      fetchedAt: now,
      current: {
        temperature: current.main.temp,
        feelsLike: current.main.feels_like,
        humidity: current.main.humidity,
        pressure: current.main.pressure,
        visibility: current.visibility === undefined ? null : current.visibility / 1000,
        precipitationProbability: nearestPrecipitationProbability(
          forecast.list,
          Date.now() / 1000
        ),
        // Current UV is a One Call (paid) field; free-tier weather has no value.
        uvIndex: null,
        windSpeed: roundTo1Decimal(current.wind.speed * 3.6),
        windDirectionDegrees: current.wind.deg,
        conditionCode: condition.code,
        conditionLabel: condition.label,
      },
      daily,
    };
  },
};
