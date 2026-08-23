import { describe, it, expect } from "vitest";
import {
  OPEN_METEO_WMO,
  OPEN_WEATHER,
  WEATHER_API,
  getCondition,
  type MusimCondition,
} from "@/lib/weather/conditions";

const VALID_CONDITIONS: MusimCondition[] = [
  "clear",
  "partly_cloudy",
  "cloudy",
  "fog",
  "rain",
  "heavy_rain",
  "snow",
  "heavy_snow",
  "thunderstorm",
  "windy",
];

describe("condition mappings", () => {
  it("every Open-Meteo WMO code maps to a non-null Musim condition", () => {
    for (const [code, mapping] of Object.entries(OPEN_METEO_WMO)) {
      expect(VALID_CONDITIONS).toContain(mapping.code);
      expect(mapping.label).toBeTruthy();
      expect(Number(code)).toBeGreaterThanOrEqual(0);
    }
  });

  it("every OpenWeather condition ID maps to a non-null Musim condition", () => {
    for (const [code, mapping] of Object.entries(OPEN_WEATHER)) {
      expect(VALID_CONDITIONS).toContain(mapping.code);
      expect(mapping.label).toBeTruthy();
      expect(Number(code)).toBeGreaterThanOrEqual(200);
    }
  });

  it("every WeatherAPI condition code maps to a non-null Musim condition", () => {
    for (const [code, mapping] of Object.entries(WEATHER_API)) {
      expect(VALID_CONDITIONS).toContain(mapping.code);
      expect(mapping.label).toBeTruthy();
      expect(Number(code)).toBeGreaterThanOrEqual(1000);
    }
  });

  it("getCondition returns correct mapping for each provider", () => {
    expect(getCondition("open-meteo", 0).code).toBe("clear");
    expect(getCondition("open-meteo", 61).code).toBe("rain");
    expect(getCondition("open-meteo", 95).code).toBe("thunderstorm");

    expect(getCondition("openweather", 800).code).toBe("clear");
    expect(getCondition("openweather", 500).code).toBe("rain");
    expect(getCondition("openweather", 200).code).toBe("thunderstorm");

    expect(getCondition("weatherapi", 1000).code).toBe("clear");
    expect(getCondition("weatherapi", 1183).code).toBe("rain");
    expect(getCondition("weatherapi", 1087).code).toBe("thunderstorm");
  });

  it("getCondition falls back to clear with a canonical label for unknown codes", () => {
    // Regression: the fallback used to be label "Unknown", which rendered verbatim in the UI
    expect(getCondition("open-meteo", 99999)).toEqual({ code: "clear", label: "Clear" });
    expect(getCondition("openweather", 99999).label).not.toBe("Unknown");
    expect(getCondition("weatherapi", 99999).label).not.toBe("Unknown");
  });

  it("getCondition maps WeatherAPI smog (observed unmapped code) to the fog family", () => {
    const mapping = getCondition("weatherapi", 1039);
    expect(mapping.code).toBe("fog");
    expect(mapping.label).toBe("Smog");
  });
});
