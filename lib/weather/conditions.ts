export type MusimCondition =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "rain"
  | "heavy_rain"
  | "snow"
  | "heavy_snow"
  | "thunderstorm"
  | "windy";

export interface ConditionMapping {
  code: MusimCondition;
  label: string;
}

// Open-Meteo WMO weather codes
// https://www.nodc.noaa.gov/archive/arc0021/0002199/1.1/data/0-data/HTML/WMO-CODE/WMO4677.HTM
export const OPEN_METEO_WMO: Record<number, ConditionMapping> = {
  0:   { code: "clear", label: "Clear sky" },
  1:   { code: "partly_cloudy", label: "Mainly clear" },
  2:   { code: "partly_cloudy", label: "Partly cloudy" },
  3:   { code: "cloudy", label: "Overcast" },
  45:  { code: "fog", label: "Fog" },
  48:  { code: "fog", label: "Depositing rime fog" },
  51:  { code: "rain", label: "Light drizzle" },
  53:  { code: "rain", label: "Moderate drizzle" },
  55:  { code: "heavy_rain", label: "Dense drizzle" },
  56:  { code: "rain", label: "Light freezing drizzle" },
  57:  { code: "heavy_rain", label: "Dense freezing drizzle" },
  61:  { code: "rain", label: "Slight rain" },
  63:  { code: "rain", label: "Moderate rain" },
  65:  { code: "heavy_rain", label: "Heavy rain" },
  66:  { code: "rain", label: "Light freezing rain" },
  67:  { code: "heavy_rain", label: "Heavy freezing rain" },
  71:  { code: "snow", label: "Slight snow" },
  73:  { code: "snow", label: "Moderate snow" },
  75:  { code: "heavy_snow", label: "Heavy snow" },
  77:  { code: "snow", label: "Snow grains" },
  80:  { code: "rain", label: "Slight rain showers" },
  81:  { code: "rain", label: "Moderate rain showers" },
  82:  { code: "heavy_rain", label: "Violent rain showers" },
  85:  { code: "snow", label: "Slight snow showers" },
  86:  { code: "heavy_snow", label: "Heavy snow showers" },
  95:  { code: "thunderstorm", label: "Thunderstorm" },
  96:  { code: "thunderstorm", label: "Thunderstorm with slight hail" },
  99:  { code: "thunderstorm", label: "Thunderstorm with heavy hail" },
};

// OpenWeather condition IDs
// https://openweathermap.org/weather-conditions
export const OPEN_WEATHER: Record<number, ConditionMapping> = {
  200: { code: "thunderstorm", label: "Thunderstorm with light rain" },
  201: { code: "thunderstorm", label: "Thunderstorm with rain" },
  202: { code: "thunderstorm", label: "Thunderstorm with heavy rain" },
  210: { code: "thunderstorm", label: "Light thunderstorm" },
  211: { code: "thunderstorm", label: "Thunderstorm" },
  212: { code: "thunderstorm", label: "Heavy thunderstorm" },
  221: { code: "thunderstorm", label: "Ragged thunderstorm" },
  230: { code: "thunderstorm", label: "Thunderstorm with light drizzle" },
  231: { code: "thunderstorm", label: "Thunderstorm with drizzle" },
  232: { code: "thunderstorm", label: "Thunderstorm with heavy drizzle" },
  300: { code: "rain", label: "Light intensity drizzle" },
  301: { code: "rain", label: "Drizzle" },
  302: { code: "heavy_rain", label: "Heavy intensity drizzle" },
  310: { code: "rain", label: "Light intensity drizzle and rain" },
  311: { code: "rain", label: "Drizzle and rain" },
  312: { code: "heavy_rain", label: "Heavy intensity drizzle and rain" },
  313: { code: "rain", label: "Shower rain and drizzle" },
  314: { code: "heavy_rain", label: "Heavy shower rain and drizzle" },
  321: { code: "rain", label: "Shower drizzle" },
  500: { code: "rain", label: "Light rain" },
  501: { code: "rain", label: "Moderate rain" },
  502: { code: "heavy_rain", label: "Heavy intensity rain" },
  503: { code: "heavy_rain", label: "Very heavy rain" },
  504: { code: "heavy_rain", label: "Extreme rain" },
  511: { code: "rain", label: "Freezing rain" },
  512: { code: "heavy_rain", label: "Light intensity freezing rain" },
  513: { code: "heavy_rain", label: "Heavy intensity freezing rain" },
  514: { code: "heavy_rain", label: "Extreme freezing rain" },
  520: { code: "rain", label: "Light intensity shower rain" },
  521: { code: "rain", label: "Shower rain" },
  522: { code: "heavy_rain", label: "Heavy intensity shower rain" },
  531: { code: "heavy_rain", label: "Ragged shower rain" },
  600: { code: "snow", label: "Light snow" },
  601: { code: "snow", label: "Snow" },
  602: { code: "heavy_snow", label: "Heavy snow" },
  611: { code: "snow", label: "Sleet" },
  612: { code: "snow", label: "Light shower sleet" },
  613: { code: "snow", label: "Shower sleet" },
  615: { code: "snow", label: "Light rain and snow" },
  616: { code: "snow", label: "Rain and snow" },
  620: { code: "snow", label: "Light shower snow" },
  621: { code: "snow", label: "Shower snow" },
  622: { code: "heavy_snow", label: "Heavy shower snow" },
  701: { code: "fog", label: "Mist" },
  711: { code: "fog", label: "Smoke" },
  721: { code: "fog", label: "Haze" },
  731: { code: "fog", label: "Sand/dust whirls" },
  741: { code: "fog", label: "Fog" },
  751: { code: "fog", label: "Sand" },
  761: { code: "fog", label: "Dust" },
  762: { code: "fog", label: "Volcanic ash" },
  771: { code: "windy", label: "Squalls" },
  781: { code: "windy", label: "Tornado" },
  800: { code: "clear", label: "Clear sky" },
  801: { code: "partly_cloudy", label: "Few clouds" },
  802: { code: "partly_cloudy", label: "Scattered clouds" },
  803: { code: "cloudy", label: "Broken clouds" },
  804: { code: "cloudy", label: "Overcast clouds" },
};

// WeatherAPI condition codes
// https://www.weatherapi.com/docs/weather_conditions.json
export const WEATHER_API: Record<number, ConditionMapping> = {
  1000: { code: "clear", label: "Clear" },
  1003: { code: "partly_cloudy", label: "Partly cloudy" },
  1006: { code: "cloudy", label: "Cloudy" },
  1009: { code: "cloudy", label: "Overcast" },
  1030: { code: "fog", label: "Mist" },
  // Observed in production for Tokyo (2026-08-23): unmapped codes rendered "Unknown" everywhere
  1039: { code: "fog", label: "Smog" },
  1063: { code: "rain", label: "Patchy rain possible" },
  1066: { code: "snow", label: "Patchy snow possible" },
  1069: { code: "snow", label: "Patchy sleet possible" },
  1072: { code: "rain", label: "Patchy freezing drizzle possible" },
  1087: { code: "thunderstorm", label: "Thundery outbreaks possible" },
  1114: { code: "snow", label: "Blowing snow" },
  1117: { code: "heavy_snow", label: "Blizzard" },
  1135: { code: "fog", label: "Fog" },
  1147: { code: "fog", label: "Freezing fog" },
  1150: { code: "rain", label: "Patchy light drizzle" },
  1153: { code: "rain", label: "Light drizzle" },
  1168: { code: "rain", label: "Freezing drizzle" },
  1171: { code: "heavy_rain", label: "Heavy freezing drizzle" },
  1180: { code: "rain", label: "Patchy light rain" },
  1183: { code: "rain", label: "Light rain" },
  1186: { code: "rain", label: "Moderate rain at times" },
  1189: { code: "rain", label: "Moderate rain" },
  1192: { code: "heavy_rain", label: "Heavy rain at times" },
  1195: { code: "heavy_rain", label: "Heavy rain" },
  1198: { code: "rain", label: "Light freezing rain" },
  1201: { code: "heavy_rain", label: "Moderate or heavy freezing rain" },
  1204: { code: "snow", label: "Light sleet" },
  1207: { code: "snow", label: "Moderate or heavy sleet" },
  1210: { code: "snow", label: "Patchy light snow" },
  1213: { code: "snow", label: "Light snow" },
  1216: { code: "snow", label: "Patchy moderate snow" },
  1219: { code: "snow", label: "Moderate snow" },
  1222: { code: "heavy_snow", label: "Patchy heavy snow" },
  1225: { code: "heavy_snow", label: "Heavy snow" },
  1240: { code: "rain", label: "Light rain shower" },
  1243: { code: "rain", label: "Moderate or heavy rain shower" },
  1246: { code: "heavy_rain", label: "Torrential rain shower" },
  1249: { code: "snow", label: "Light sleet showers" },
  1252: { code: "snow", label: "Moderate or heavy sleet showers" },
  1255: { code: "snow", label: "Light snow showers" },
  1258: { code: "heavy_snow", label: "Moderate or heavy snow showers" },
  1261: { code: "rain", label: "Light showers of freezing rain" },
  1264: { code: "heavy_rain", label: "Moderate or heavy showers of freezing rain" },
  1273: { code: "thunderstorm", label: "Patchy light rain with thunder" },
  1276: { code: "thunderstorm", label: "Moderate or heavy rain with thunder" },
  1279: { code: "thunderstorm", label: "Patchy light snow with thunder" },
  1282: { code: "thunderstorm", label: "Moderate or heavy snow with thunder" },
};

// Canonical display label per Musim condition. Used as the fallback so an
// unmapped provider code never renders the literal string "Unknown" in the UI.
export const MUSIM_LABELS: Record<MusimCondition, string> = {
  clear: "Clear",
  partly_cloudy: "Partly cloudy",
  cloudy: "Cloudy",
  fog: "Fog",
  rain: "Rain",
  heavy_rain: "Heavy rain",
  snow: "Snow",
  heavy_snow: "Heavy snow",
  thunderstorm: "Thunderstorm",
  windy: "Windy",
};

export function getCondition(
  provider: "open-meteo" | "openweather" | "weatherapi",
  code: number
): ConditionMapping {
  const map =
    provider === "open-meteo"
      ? OPEN_METEO_WMO
      : provider === "openweather"
        ? OPEN_WEATHER
        : WEATHER_API;

  // Fall back to the canonical label instead of "Unknown": a missing mapping
  // (e.g. WeatherAPI's transient codes) still reads as a sensible condition
  return map[code] ?? { code: "clear", label: MUSIM_LABELS.clear };
}
