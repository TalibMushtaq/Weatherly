import { describe, it, expect } from "vitest";
import { mergeWeather, computeDayConfidence } from "@/lib/weather/merge";
import type { PartialWeather } from "@/lib/weather/types";

type PartialDaily = PartialWeather["daily"][number];

function makeDay(overrides: Partial<PartialDaily> = {}): PartialDaily {
  return {
    date: "2026-08-23",
    temperatureMinC: 14,
    temperatureMaxC: 22,
    precipitationProbability: 0,
    condition: { code: "clear", label: "Clear" },
    sunrise: "2026-08-23T06:12:00.000Z",
    sunset: "2026-08-23T16:38:00.000Z",
    ...overrides,
  };
}

function makePartial(overrides: Partial<PartialWeather> = {}): PartialWeather {
  return {
    location: { id: 1, name: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.68, longitude: 139.69, timezone: "Asia/Tokyo" },
    current: {
      temperatureC: 19,
      feelsLikeC: 18,
      humidity: 50,
      pressureHpa: 1018,
      visibilityKm: 10,
      precipitationProbability: 0,
      uvIndex: 4,
      wind: { speedKmh: 5, directionDegrees: 90, directionLabel: "E" },
      condition: { code: "clear", label: "Clear" },
    },
    daily: [makeDay()],
    fetchedAt: "2026-08-23T12:00:00.000Z",
    schemaVersion: 2,
    ...overrides,
  };
}

describe("mergeWeather", () => {
  it("all 3 providers agree", () => {
    const result = mergeWeather([makePartial(), makePartial(), makePartial()]);

    expect(result.current.temperatureC).toBe(19);
    expect(result.current.condition.code).toBe("clear");
    expect(result.confidence).toBe("high");
    expect(result.schemaVersion).toBe(2);
  });

  it("one outlier in temperature", () => {
    const p1 = makePartial({ current: { ...makePartial().current, temperatureC: 19 } });
    const p2 = makePartial({ current: { ...makePartial().current, temperatureC: 19 } });
    const p3 = makePartial({ current: { ...makePartial().current, temperatureC: 30 } });
    expect(mergeWeather([p1, p2, p3]).current.temperatureC).toBe(19);
  });

  it("2 succeed → medium confidence", () => {
    expect(mergeWeather([makePartial(), makePartial()]).confidence).toBe("medium");
  });

  it("1 succeeds → low confidence", () => {
    expect(mergeWeather([makePartial()]).confidence).toBe("low");
  });

  it("wind direction near 0/360 wraparound", () => {
    const p1 = makePartial({ current: { ...makePartial().current, wind: { speedKmh: 5, directionDegrees: 350, directionLabel: "" } } });
    const p2 = makePartial({ current: { ...makePartial().current, wind: { speedKmh: 5, directionDegrees: 10, directionLabel: "" } } });
    const result = mergeWeather([p1, p2]);
    expect(result.current.wind.directionDegrees % 360).toBe(0);
  });

  it("condition majority vote", () => {
    const p1 = makePartial({ current: { ...makePartial().current, condition: { code: "clear", label: "Clear" } } });
    const p2 = makePartial({ current: { ...makePartial().current, condition: { code: "clear", label: "Clear" } } });
    const p3 = makePartial({ current: { ...makePartial().current, condition: { code: "cloudy", label: "Cloudy" } } });
    expect(mergeWeather([p1, p2, p3]).current.condition.code).toBe("clear");
  });

  it("merged label is the canonical label for the winning code", () => {
    // Providers attach their own wording to the same code; the UI should show
    // one stable Musim label rather than whichever provider sorted first.
    const p1 = makePartial({ current: { ...makePartial().current, condition: { code: "partly_cloudy", label: "Mainly clear" } } });
    const p2 = makePartial({ current: { ...makePartial().current, condition: { code: "partly_cloudy", label: "Scattered clouds" } } });
    const result = mergeWeather([p1, p2]);
    expect(result.current.condition.code).toBe("partly_cloudy");
    expect(result.current.condition.label).toBe("Partly cloudy");
  });

  it("merged temperatures are capped at one decimal place", () => {
    const p1 = makePartial({ daily: [makeDay({ temperatureMinC: 14.2, temperatureMaxC: 22.3 })] });
    const p2 = makePartial({ daily: [makeDay({ temperatureMinC: 14.4, temperatureMaxC: 22.35, precipitationProbability: 10 })] });
    const result = mergeWeather([p1, p2]);
    expect(result.daily[0].temperatureMaxC).toBeCloseTo(22.3, 5);
    expect(Number(result.daily[0].temperatureMaxC.toFixed(1))).toBe(result.daily[0].temperatureMaxC);
    expect(Number(result.daily[0].temperatureMinC.toFixed(1))).toBe(result.daily[0].temperatureMinC);
  });

  it("excludes unavailable fields instead of treating null as zero", () => {
    const p1 = makePartial({
      current: { ...makePartial().current, visibilityKm: 10, precipitationProbability: 40, uvIndex: 6 },
    });
    const p2 = makePartial({
      current: { ...makePartial().current, visibilityKm: null, precipitationProbability: null, uvIndex: null },
    });

    const result = mergeWeather([p1, p2]);

    expect(result.current.visibilityKm).toBe(10);
    expect(result.current.precipitationProbability).toBe(40);
    expect(result.current.uvIndex).toBe(6);
  });

  it("UV index prefers the highest available reading", () => {
    const p1 = makePartial({ current: { ...makePartial().current, uvIndex: 4 } });
    const p2 = makePartial({ current: { ...makePartial().current, uvIndex: 6 } });
    const p3 = makePartial({ current: { ...makePartial().current, uvIndex: null } });
    expect(mergeWeather([p1, p2, p3]).current.uvIndex).toBe(6);
  });

  it("rounds wind speed and integer condition values", () => {
    const p1 = makePartial({ current: { ...makePartial().current, wind: { speedKmh: 9.251999, directionDegrees: 140, directionLabel: "" }, humidity: 89.6 } });
    const result = mergeWeather([p1]);
    expect(result.current.wind.speedKmh).toBe(9.3);
    expect(result.current.humidity).toBe(90);
  });

  it("daily forecast merges correctly and carries per-day confidence", () => {
    const p1 = makePartial({ daily: [makeDay({ temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0 })] });
    const p2 = makePartial({ daily: [makeDay({ temperatureMinC: 13, temperatureMaxC: 21, precipitationProbability: 10 })] });

    const result = mergeWeather([p1, p2]);

    expect(result.daily).toHaveLength(1);
    expect(result.daily[0].temperatureMaxC).toBe(21.5);
    expect(result.daily[0].temperatureMinC).toBe(13.5);
    expect(result.daily[0].precipitationProbability).toBe(5);
    expect(result.daily[0].confidence).toBe("medium");
  });

  it("takes the first non-empty sunrise/sunset for a date", () => {
    const openWeatherOnly = makePartial({ daily: [makeDay({ date: "2026-08-24", sunrise: "", sunset: "" })] });
    const openMeteo = makePartial({ daily: [makeDay({ date: "2026-08-24", sunrise: "2026-08-23T21:06:00.000Z", sunset: "2026-08-24T08:42:00.000Z" })] });

    const result = mergeWeather([openWeatherOnly, openMeteo]);

    expect(result.daily[0].sunrise).toBe("2026-08-23T21:06:00.000Z");
    expect(result.daily[0].sunset).toBe("2026-08-24T08:42:00.000Z");
  });

  it("days with only one provider are low confidence", () => {
    const p1 = makePartial({ daily: [makeDay({ date: "2026-08-23" }), makeDay({ date: "2026-08-24" })] });
    const p2 = makePartial({ daily: [makeDay({ date: "2026-08-23" })] });
    const p3 = makePartial({ daily: [makeDay({ date: "2026-08-23" })] });

    const result = mergeWeather([p1, p2, p3]);
    const day0 = result.daily.find((d) => d.date === "2026-08-23")!;
    const day1 = result.daily.find((d) => d.date === "2026-08-24")!;

    expect(day0.confidence).toBe("high");
    expect(day1.confidence).toBe("low");
  });
});

describe("computeDayConfidence", () => {
  const day = (date: string) => makeDay({ date });

  it("3 providers with data → high", () => {
    const ps = [makePartial(), makePartial(), makePartial()];
    expect(computeDayConfidence("2026-08-23", ps)).toBe("high");
  });

  it("2 providers with data → medium", () => {
    const p1 = makePartial({ daily: [day("2026-08-23")] });
    const p2 = makePartial({ daily: [day("2026-08-23")] });
    const p3 = makePartial({ daily: [] });
    expect(computeDayConfidence("2026-08-23", [p1, p2, p3])).toBe("medium");
  });

  it("1 provider with data → low", () => {
    const p1 = makePartial({ daily: [day("2026-08-23")] });
    const p2 = makePartial({ daily: [] });
    const p3 = makePartial({ daily: [] });
    expect(computeDayConfidence("2026-08-23", [p1, p2, p3])).toBe("low");
  });
});
