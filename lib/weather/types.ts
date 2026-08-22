export const CURRENT_SCHEMA_VERSION = 1;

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

  current: {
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

  daily: Array<{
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
  }>;

  fetchedAt: string;

  sources: Array<{
    provider: string;
    fetchedAt: string;
    latencyMs: number;
  }>;

  confidence: "high" | "medium" | "low";

  schemaVersion: number;
};
