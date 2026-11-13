// Bumped when the merged payload semantics change. Cache reads treat any other
// version as stale and attempt a refresh before serving it.
export const CURRENT_SCHEMA_VERSION = 2;

export type Confidence = "high" | "medium" | "low";

export type CurrentWeather = {
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  pressureHpa: number;
  visibilityKm: number;
  precipitationProbability: number;
  uvIndex: number;

  wind: {
    speedKmh: number;
    directionDegrees: number;
    directionLabel: string;
  };

  condition: {
    code: string;
    label: string;
  };
};

export type DailyForecast = {
  date: string;
  temperatureMinC: number;
  temperatureMaxC: number;
  precipitationProbability: number;
  condition: {
    code: string;
    label: string;
  };
  sunrise: string;
  sunset: string;
  confidence: Confidence;
};

// Provider payloads may lack a field entirely (free tiers do not expose current
// probability, UV, or visibility). Null means "unknown", not zero, so the merge
// can exclude it instead of letting a sentinel drag the result down.
export type PartialCurrentWeather = Omit<
  CurrentWeather,
  "visibilityKm" | "precipitationProbability" | "uvIndex"
> & {
  visibilityKm: number | null;
  precipitationProbability: number | null;
  uvIndex: number | null;
};

export type PartialWeather = {
  location: NormalizedWeather["location"];
  current: PartialCurrentWeather;
  daily: Array<Omit<DailyForecast, "confidence">>;
  fetchedAt: string;
  schemaVersion: number;
};

export type NormalizedWeather = {
  location: {
    id: number;
    name: string;
    country: string;
    countryCode: string;
    latitude: number;
    longitude: number;
    timezone: string;
  };

  current: CurrentWeather;

  daily: DailyForecast[];

  fetchedAt: string;

  sources: Array<{
    provider: string;
    fetchedAt: string;
    latencyMs: number;
  }>;

  confidence: Confidence;

  schemaVersion: number;
};
