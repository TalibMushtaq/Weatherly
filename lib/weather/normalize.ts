import type { ProviderWeather } from "@/lib/providers/types";
import type { PartialWeather } from "./types";
import { CURRENT_SCHEMA_VERSION } from "./types";

function directionLabel(degrees: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
                "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const index = Math.round(degrees / 22.5) % 16;
  return dirs[index];
}

export function normalizeWeather(
  provider: ProviderWeather,
  location: PartialWeather["location"],
  latencyMs: number
): PartialWeather {
  // Per-provider latency is recorded on the snapshot; normalization itself does
  // not consume it, but keeping the parameter preserves the collector contract.
  void latencyMs;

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
      // Providers already map their raw codes to canonical Musim conditions via
      // getCondition(); re-mapping here would coerce e.g. "partly_cloudy" through
      // Number() into NaN and collapse every entry to the clear fallback
      condition: {
        code: provider.current.conditionCode,
        label: provider.current.conditionLabel,
      },
    },
    daily: provider.daily.map((d) => ({
      date: d.date,
      temperatureMinC: d.temperatureMin,
      temperatureMaxC: d.temperatureMax,
      precipitationProbability: d.precipitationProbability,
      condition: {
        code: d.conditionCode,
        label: d.conditionLabel,
      },
      sunrise: d.sunrise,
      sunset: d.sunset,
    })),
    fetchedAt: provider.fetchedAt,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
}
