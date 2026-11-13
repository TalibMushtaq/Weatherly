import { z } from "zod";
import type { WeatherProvider, ProviderWeather } from "./types";
import { getCondition } from "@/lib/weather/conditions";
import { fetchJson } from "./http";

const CurrentSchema = z.object({
  time: z.string(),
  temperature_2m: z.number(),
  relative_humidity_2m: z.number(),
  apparent_temperature: z.number(),
  weather_code: z.number(),
  // pressure_msl matches the sea-level pressure reported by the other two
  // providers; surface_pressure would mix station pressure into the median.
  pressure_msl: z.number(),
  wind_speed_10m: z.number(),
  wind_direction_10m: z.number(),
  uv_index: z.number().optional(),
});

const HourlySchema = z.object({
  time: z.array(z.string()),
  visibility: z.array(z.number().nullable()),
  precipitation_probability: z.array(z.number().nullable()),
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
  // Open-Meteo returns local wall-clock time when timezone=auto. The offset is
  // required to convert those strings to real UTC.
  utc_offset_seconds: z.number(),
  current: CurrentSchema,
  // Optional so a response without the hourly block still yields current
  // conditions; the unavailable fields merge as null.
  hourly: HourlySchema.optional(),
  daily: DailySchema,
});

function mapCondition(wmoCode: number): { code: string; label: string } {
  return getCondition("open-meteo", wmoCode);
}

function localToUtcIso(localIso: string, offsetSeconds: number): string {
  if (!localIso) return "";
  const asUtcMs = Date.parse(`${localIso}Z`);
  if (Number.isNaN(asUtcMs)) return "";
  return new Date(asUtcMs - offsetSeconds * 1000).toISOString();
}

// current.time is usually on the hour but can be offset by the request minute;
// pick the exact slot when present, otherwise the last hour at or before now.
function currentHourIndex(hourly: z.infer<typeof HourlySchema>, currentTime: string): number {
  const exact = hourly.time.indexOf(currentTime);
  if (exact !== -1) return exact;

  let index = -1;
  for (let i = 0; i < hourly.time.length; i += 1) {
    if (hourly.time[i] <= currentTime) index = i;
    else break;
  }
  return index === -1 ? 0 : index;
}

export const openMeteoProvider: WeatherProvider = {
  name: "open-meteo",

  async getWeather(latitude: number, longitude: number): Promise<ProviderWeather> {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(latitude));
    url.searchParams.set("longitude", String(longitude));
    url.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,uv_index"
    );
    url.searchParams.set("hourly", "visibility,precipitation_probability");
    url.searchParams.set(
      "daily",
      "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset"
    );
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "8");

    const raw = await fetchJson<unknown>(url.toString(), { provider: "Open-Meteo" });
    const parsed = OpenMeteoResponseSchema.parse(raw);
    const now = new Date().toISOString();
    const offset = parsed.utc_offset_seconds;
    const hourIndex = parsed.hourly ? currentHourIndex(parsed.hourly, parsed.current.time) : -1;
    const visibilityMeters =
      parsed.hourly && hourIndex >= 0 ? parsed.hourly.visibility[hourIndex] ?? null : null;
    const precipProbability =
      parsed.hourly && hourIndex >= 0
        ? parsed.hourly.precipitation_probability[hourIndex] ?? null
        : null;

    const condition = mapCondition(parsed.current.weather_code);

    return {
      provider: "open-meteo",
      fetchedAt: now,
      current: {
        temperature: parsed.current.temperature_2m,
        feelsLike: parsed.current.apparent_temperature,
        humidity: parsed.current.relative_humidity_2m,
        pressure: parsed.current.pressure_msl,
        visibility: visibilityMeters === null ? null : visibilityMeters / 1000,
        precipitationProbability: precipProbability,
        uvIndex: parsed.current.uv_index ?? null,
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
          sunrise: localToUtcIso(parsed.daily.sunrise[i], offset),
          sunset: localToUtcIso(parsed.daily.sunset[i], offset),
        };
      }),
    };
  },
};
