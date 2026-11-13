import { z } from "zod";
import type { WeatherProvider, ProviderWeather } from "./types";
import { getCondition } from "@/lib/weather/conditions";
import { fetchJson } from "./http";

const WeatherConditionSchema = z.object({
  text: z.string(),
  icon: z.string(),
  code: z.number(),
});

const CurrentSchema = z.object({
  temp_c: z.number(),
  feelslike_c: z.number(),
  humidity: z.number(),
  pressure_mb: z.number(),
  vis_km: z.number(),
  wind_kph: z.number(),
  wind_degree: z.number(),
  uv: z.number(),
  // Local wall-clock timestamp; used to pick the matching hourly rain chance.
  // Optional so a partial response falls back to the daily chance instead of
  // failing the whole provider.
  last_updated: z.string().optional(),
  condition: WeatherConditionSchema,
});

const ForecastHourSchema = z.object({
  time: z.string(),
  chance_of_rain: z.number(),
});

const ForecastDaySchema = z.object({
  date: z.string(),
  day: z.object({
    maxtemp_c: z.number(),
    mintemp_c: z.number(),
    daily_chance_of_rain: z.number(),
    condition: WeatherConditionSchema,
  }),
  // Optional so older/partial responses still normalize.
  hour: z.array(ForecastHourSchema).optional(),
  astro: z.object({
    sunrise: z.string(),
    sunset: z.string(),
  }),
});

const ForecastSchema = z.object({
  forecastday: z.array(ForecastDaySchema),
});

const WeatherAPIResponseSchema = z.object({
  location: z.object({
    tz_id: z.string(),
  }),
  current: CurrentSchema,
  forecast: ForecastSchema,
});

function mapCondition(code: number): { code: string; label: string } {
  return getCondition("weatherapi", code);
}

/**
 * WeatherAPI returns sunrise/sunset as local-time strings like "06:30 AM"
 * with no timezone attached. We combine the forecast date + time string +
 * the IANA timezone (tz_id) from the API response to produce ISO-8601 UTC.
 */
function astroTimeToUtcIso(date: string, timeStr: string, timezone: string): string {
  try {
    // timeStr looks like "06:30 AM"
    const [timePart, meridiem] = timeStr.split(" ");
    const [hourStr, minuteStr] = timePart.split(":");
    let hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr, 10);
    if (meridiem === "PM" && hour !== 12) hour += 12;
    if (meridiem === "AM" && hour === 12) hour = 0;

    // Determine the UTC offset for this timezone on this specific date using Intl.
    const localDateStr = `${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;

    // Trick: format a known UTC epoch in the target timezone to find its offset.
    const refDate = new Date(`${date}T12:00:00Z`);
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      minute: "numeric",
      hour12: false,
      timeZoneName: "longOffset",
    });
    const parts = formatter.formatToParts(refDate);
    const tzOffsetPart = parts.find((p) => p.type === "timeZoneName")?.value ?? "UTC+0";

    // tzOffsetPart looks like "GMT+5:30" or "GMT-4"
    const offsetMatch = tzOffsetPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    let offsetMinutes = 0;
    if (offsetMatch) {
      const sign = offsetMatch[1] === "+" ? 1 : -1;
      const h = parseInt(offsetMatch[2], 10);
      const m = parseInt(offsetMatch[3] ?? "0", 10);
      offsetMinutes = sign * (h * 60 + m);
    }

    const localMs =
      new Date(localDateStr + "Z").getTime() - offsetMinutes * 60 * 1000;
    return new Date(localMs).toISOString();
  } catch {
    return `${date}T00:00:00.000Z`;
  }
}

function currentChanceOfRain(
  day: z.infer<typeof ForecastDaySchema>,
  lastUpdated: string
): number {
  // "YYYY-MM-DD HH:mm" -> compare the hour prefix, which is stable across
  // minute rounding between current.last_updated and the hourly slot.
  const prefix = lastUpdated.slice(0, 13);
  const hour = day.hour?.find((entry) => entry.time.slice(0, 13) === prefix);
  return hour?.chance_of_rain ?? day.day.daily_chance_of_rain;
}

export const weatherApiProvider: WeatherProvider = {
  name: "weatherapi",

  async getWeather(latitude: number, longitude: number): Promise<ProviderWeather> {
    const apiKey = process.env.WEATHERAPI_API_KEY ?? "";
    if (!apiKey) {
      throw new Error("WEATHERAPI_API_KEY not configured");
    }

    const url = `https://api.weatherapi.com/v1/forecast.json?key=${apiKey}&q=${latitude},${longitude}&days=3&aqi=no&alerts=no`;
    const raw = await fetchJson<unknown>(url, { provider: "WeatherAPI" });
    const parsed = WeatherAPIResponseSchema.parse(raw);

    const condition = mapCondition(parsed.current.condition.code);
    const now = new Date().toISOString();
    const timezone = parsed.location.tz_id;
    const today = parsed.forecast.forecastday[0];

    const daily = parsed.forecast.forecastday.map((day) => {
      const dailyCondition = mapCondition(day.day.condition.code);
      return {
        date: day.date,
        temperatureMax: day.day.maxtemp_c,
        temperatureMin: day.day.mintemp_c,
        precipitationProbability: day.day.daily_chance_of_rain,
        conditionCode: dailyCondition.code,
        conditionLabel: dailyCondition.label,
        sunrise: astroTimeToUtcIso(day.date, day.astro.sunrise, timezone),
        sunset: astroTimeToUtcIso(day.date, day.astro.sunset, timezone),
      };
    });

    return {
      provider: "weatherapi",
      fetchedAt: now,
      current: {
        temperature: parsed.current.temp_c,
        feelsLike: parsed.current.feelslike_c,
        humidity: parsed.current.humidity,
        pressure: parsed.current.pressure_mb,
        visibility: parsed.current.vis_km,
        precipitationProbability: today
          ? currentChanceOfRain(today, parsed.current.last_updated ?? "")
          : null,
        uvIndex: parsed.current.uv,
        windSpeed: parsed.current.wind_kph,
        windDirectionDegrees: parsed.current.wind_degree,
        conditionCode: condition.code,
        conditionLabel: condition.label,
      },
      daily,
    };
  },
};
