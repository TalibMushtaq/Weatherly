export interface ProviderWeatherCurrent {
  temperature: number;
  feelsLike: number;
  humidity: number;
  pressure: number;
  // Free tiers do not all expose these. null means "not reported", which the
  // merge excludes; 0 would incorrectly count as a real observation.
  visibility: number | null;
  precipitationProbability: number | null;
  uvIndex: number | null;
  windSpeed: number;
  windDirectionDegrees: number;
  conditionCode: string;
  conditionLabel: string;
}

export interface ProviderWeatherDaily {
  date: string;
  temperatureMin: number;
  temperatureMax: number;
  precipitationProbability: number;
  conditionCode: string;
  conditionLabel: string;
  sunrise: string;
  sunset: string;
}

export interface ProviderWeather {
  provider: string;
  fetchedAt: string;
  current: ProviderWeatherCurrent;
  daily: ProviderWeatherDaily[];
}

export interface WeatherProvider {
  name: string;
  getWeather(latitude: number, longitude: number): Promise<ProviderWeather>;
}
