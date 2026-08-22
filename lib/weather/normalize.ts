import type { ProviderWeather } from "@/lib/providers/types";
import type { NormalizedWeather } from "./types";
import { CURRENT_SCHEMA_VERSION } from "./types";
import { getCondition } from "./conditions";

function directionLabel(degrees: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
                "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = Math.round(degrees / 22.5) % 16;
  return dirs[index];
}

export function normalizeWeather(
  provider: ProviderWeather,
  location: NormalizedWeather["location"],
  latencyMs: number
): Omit<NormalizedWeather, "sources" | "confidence" | "daily"> & {
  daily: NormalizedWeather["daily"];
} {
  const providerName = provider.provider as "open-meteo" | "openweather" | "weatherapi";
  const condition = getCondition(providerName, Number(provider.current.conditionCode));

  return {
    location,
    current: {
      temperatureC: provider.current.temperature,
      feelsLikeC: provider.current.feelsLike,
      humidity: provider.current.humidity,
      pressureHpa: provider.current.pressure,
      visibilityKm: provider.current.visibility,
      precipitationProbability: provider.current.precipitationProbability,
      uvIndex: provider.current.uvIndex,
      wind: {
        speedKmh: provider.current.windSpeed,
        directionDegrees: provider.current.windDirectionDegrees,
        directionLabel: directionLabel(provider.current.windDirectionDegrees),
      },
      condition: {
        code: condition.code,
        label: condition.label,
      },
    },
    daily: provider.daily.map((d) => {
      const dailyCondition = getCondition(providerName, Number(d.conditionCode));
      return {
        date: d.date,
        temperatureMinC: d.temperatureMin,
        temperatureMaxC: d.temperatureMax,
        precipitationProbability: d.precipitationProbability,
        condition: {
          code: dailyCondition.code,
          label: dailyCondition.label,
        },
        sunrise: d.sunrise,
        sunset: d.sunset,
      };
    }),
    fetchedAt: provider.fetchedAt,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
}
