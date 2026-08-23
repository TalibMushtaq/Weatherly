import { describe, it, expect } from "vitest";
import { mergeWeather, computeDayConfidence } from "@/lib/weather/merge";
import type { NormalizedWeather } from "@/lib/weather/types";

type PartialWeather = Omit<NormalizedWeather, "sources" | "confidence">;

function makePartial(overrides: Partial<PartialWeather> = {}): PartialWeather {
  return {
    location: { id: 1, name: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.68, longitude: 139.69, timezone: "Asia/Tokyo" },
    current: {
      temperatureC: 19, feelsLikeC: 18, humidity: 50, pressureHpa: 1018,
      visibilityKm: 10, precipitationProbability: 0, uvIndex: 4,
      wind: { speedKmh: 5, directionDegrees: 90, directionLabel: "E" },
      condition: { code: "clear", label: "Clear" },
    },
    daily: [
      { date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" },
      { date: "2026-08-24", temperatureMinC: 12, temperatureMaxC: 20, precipitationProbability: 70, condition: { code: "rain", label: "Rain" }, sunrise: "06:13", sunset: "16:37" },
    ],
    fetchedAt: "2026-08-23T12:00:00.000Z",
    schemaVersion: 1,
    ...overrides,
  };
}

describe("mergeWeather", () => {
  it("all 3 providers agree", () => {
    const p1 = makePartial();
    const p2 = makePartial();
    const p3 = makePartial();
    const result = mergeWeather([p1, p2, p3]);

    expect(result.current.temperatureC).toBe(19);
    expect(result.current.condition.code).toBe("clear");
    expect(result.confidence).toBe("high");
  });

  it("one outlier in temperature", () => {
    const p1 = makePartial({ current: { ...makePartial().current, temperatureC: 19 } });
    const p2 = makePartial({ current: { ...makePartial().current, temperatureC: 19 } });
    const p3 = makePartial({ current: { ...makePartial().current, temperatureC: 30 } });
    const result = mergeWeather([p1, p2, p3]);
    expect(result.current.temperatureC).toBe(19);
  });

  it("2 succeed → medium confidence", () => {
    const p1 = makePartial();
    const p2 = makePartial();
    const result = mergeWeather([p1, p2]);
    expect(result.confidence).toBe("medium");
  });

  it("1 succeeds → low confidence", () => {
    const p1 = makePartial();
    const result = mergeWeather([p1]);
    expect(result.confidence).toBe("low");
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
    const result = mergeWeather([p1, p2, p3]);
    expect(result.current.condition.code).toBe("clear");
  });

  it("merged label comes from the winning code, not the first provider", () => {
    // Regression: label used to be partials[0]'s verbatim, so one provider's
    // unmapped-condition fallback ("Unknown") leaked into the merged payload
    const p1 = makePartial({ current: { ...makePartial().current, condition: { code: "clear", label: "Unknown" } } });
    const p2 = makePartial({ current: { ...makePartial().current, condition: { code: "rain", label: "Rain" } } });
    const p3 = makePartial({ current: { ...makePartial().current, condition: { code: "rain", label: "Light rain" } } });
    const result = mergeWeather([p1, p2, p3]);
    expect(result.current.condition.code).toBe("rain");
    expect(result.current.condition.label).toBe("Rain");
  });

  it("merged temperatures are capped at one decimal place", () => {
    const p1 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 14.2, temperatureMaxC: 22.3, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" },
    ]});
    const p2 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 14.4, temperatureMaxC: 22.35, precipitationProbability: 10, condition: { code: "partly_cloudy", label: "Partly cloudy" }, sunrise: "06:12", sunset: "16:38" },
    ]});
    const result = mergeWeather([p1, p2]);
    expect(result.daily[0].temperatureMaxC).toBeCloseTo(22.3, 5);
    expect(Number(result.daily[0].temperatureMaxC.toFixed(1))).toBe(result.daily[0].temperatureMaxC);
    expect(Number(result.daily[0].temperatureMinC.toFixed(1))).toBe(result.daily[0].temperatureMinC);
  });

  it("UV index prefers best coverage provider (max)", () => {
    const p1 = makePartial({ current: { ...makePartial().current, uvIndex: 4 } });
    const p2 = makePartial({ current: { ...makePartial().current, uvIndex: 6 } });
    const result = mergeWeather([p1, p2]);
    expect(result.current.uvIndex).toBe(6);
  });

  it("daily forecast merges correctly", () => {
    const p1 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" },
    ]});
    const p2 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 13, temperatureMaxC: 21, precipitationProbability: 10, condition: { code: "partly_cloudy", label: "Partly cloudy" }, sunrise: "06:12", sunset: "16:38" },
    ]});
    const result = mergeWeather([p1, p2]);
    expect(result.daily).toHaveLength(1);
    expect(result.daily[0].temperatureMaxC).toBe(21.5);
    expect(result.daily[0].temperatureMinC).toBe(13.5);
  });

  it("per-day confidence: day with 1/3 providers gets low while others stay high", () => {
    const p1 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" },
      { date: "2026-08-24", temperatureMinC: 12, temperatureMaxC: 20, precipitationProbability: 70, condition: { code: "rain", label: "Rain" }, sunrise: "06:13", sunset: "16:37" },
    ]});
    const p2 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" },
    ]});
    const p3 = makePartial({ daily: [
      { date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" },
    ]});

    const day0Confidence = computeDayConfidence(0, [p1, p2, p3]);
    const day1Confidence = computeDayConfidence(1, [p1, p2, p3]);
    expect(day0Confidence).toBe("high");
    expect(day1Confidence).toBe("low");
  });
});

describe("computeDayConfidence", () => {
  it("3 providers with data → high", () => {
    const ps = [makePartial(), makePartial(), makePartial()];
    expect(computeDayConfidence(0, ps)).toBe("high");
  });

  it("2 providers with data → medium", () => {
    const p1 = makePartial({ daily: [{ date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" }] });
    const p2 = makePartial({ daily: [{ date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" }] });
    const p3 = makePartial({ daily: [] });
    expect(computeDayConfidence(0, [p1, p2, p3])).toBe("medium");
  });

  it("1 provider with data → low", () => {
    const p1 = makePartial({ daily: [{ date: "2026-08-23", temperatureMinC: 14, temperatureMaxC: 22, precipitationProbability: 0, condition: { code: "clear", label: "Clear" }, sunrise: "06:12", sunset: "16:38" }] });
    const p2 = makePartial({ daily: [] });
    const p3 = makePartial({ daily: [] });
    expect(computeDayConfidence(0, [p1, p2, p3])).toBe("low");
  });
});
