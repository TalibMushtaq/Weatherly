import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/weather/route";
import * as weatherService from "@/lib/weather/service";
import { resetConfigForTests } from "@/lib/config/env";
import { resetRateLimitForTests } from "@/lib/http/rate-limit";

vi.mock("@/lib/weather/service", () => ({
  activateLocation: vi.fn(),
  getWeather: vi.fn(),
}));

const WEATHER = {
  location: {
    id: 1,
    name: "Tokyo",
    country: "Japan",
    countryCode: "JP",
    latitude: 35.6895,
    longitude: 139.6917,
    timezone: "Asia/Tokyo",
  },
  current: {
    temperatureC: 20,
    feelsLikeC: 19,
    humidity: 50,
    pressureHpa: 1015,
    visibilityKm: 10,
    precipitationProbability: 10,
    uvIndex: 3,
    wind: { speedKmh: 5, directionDegrees: 90, directionLabel: "E" },
    condition: { code: "clear", label: "Clear" },
  },
  daily: [],
  fetchedAt: "2026-11-13T00:00:00.000Z",
  sources: [],
  confidence: "high" as const,
  schemaVersion: 2,
  cacheStatus: "fresh" as const,
  cache: { status: "fresh" as const, nextRefreshAt: null },
};

function getRequest(query: string): NextRequest {
  return new NextRequest(`http://localhost/api/weather${query}`);
}

describe("GET /api/weather", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("RATE_LIMIT_ENABLED", "false");
    resetConfigForTests();
    resetRateLimitForTests();
    vi.mocked(weatherService.activateLocation).mockResolvedValue({ id: 1, locationKey: "tokyo-jp" });
    vi.mocked(weatherService.getWeather).mockResolvedValue(WEATHER);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetConfigForTests();
  });

  it("returns the full location metadata and schema version", async () => {
    const response = await GET(getRequest("?location=tokyo-jp"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.location.timezone).toBe("Asia/Tokyo");
    expect(body.location.countryCode).toBe("JP");
    expect(body.schemaVersion).toBe(2);
    expect(response.headers.get("Cache-Control")).toContain("max-age=60");
  });

  it("rejects an invalid location key", async () => {
    const response = await GET(getRequest("?location="));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_REQUEST");
  });

  it("returns 404 when the location is unknown", async () => {
    vi.mocked(weatherService.activateLocation).mockResolvedValue(null);

    const response = await GET(getRequest("?location=nowhere-xx"));

    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("LOCATION_NOT_FOUND");
  });

  it("maps total provider failure to 503", async () => {
    vi.mocked(weatherService.getWeather).mockRejectedValue(
      new Error("Failed to fetch weather data")
    );

    const response = await GET(getRequest("?location=tokyo-jp"));

    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("WEATHER_UNAVAILABLE");
  });
});
