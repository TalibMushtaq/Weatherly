import type { CacheStatus } from "@/lib/cache/service";
import type { NormalizedWeather } from "@/lib/weather/types";

/**
 * Wire format for GET /api/weather. Kept explicit so the route, service tests,
 * and the client agree on the payload instead of casting NormalizedWeather and
 * silently losing fields such as location.timezone.
 */
export type WeatherResponse = {
  location: NormalizedWeather["location"] & { key: string };
  current: NormalizedWeather["current"];
  daily: NormalizedWeather["daily"];
  fetchedAt: string;
  confidence: NormalizedWeather["confidence"];
  sources: NormalizedWeather["sources"];
  schemaVersion: number;
  cache: {
    status: CacheStatus;
    nextRefreshAt: string | null;
  };
};

/** Wire format for GET /api/weather/<locationKey>/sources. */
export type ProviderSourceData = {
  locationKey: string;
  fetchedAt: string;
  nextRefreshAt: string | null;
  mergedValues: NormalizedWeather["current"];
  providers: Array<{
    name: string;
    success: boolean;
    latencyMs: number | null;
    errorMessage: string | null;
    rawValues?: {
      temperatureC: number;
      humidity: number;
      pressureHpa: number;
      windSpeedKmh: number;
      uvIndex: number | null;
    };
  }>;
  mergeStrategies: Record<string, string>;
};

export type WeatherWithCache = NormalizedWeather & {
  cacheStatus: CacheStatus;
  cache: { status: CacheStatus; nextRefreshAt: string | null };
};

export function toWeatherResponse(w: WeatherWithCache, key: string): WeatherResponse {
  return {
    location: { ...w.location, key },
    current: w.current,
    daily: w.daily,
    fetchedAt: w.fetchedAt,
    confidence: w.confidence,
    sources: w.sources,
    schemaVersion: w.schemaVersion,
    cache: w.cache,
  };
}
