export interface ProviderWeatherCurrent {
  temperature: number;
  feelsLike: number;
  humidity: number;
  pressure: number;
  visibility: number;
  precipitationProbability: number;
  uvIndex: number;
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
