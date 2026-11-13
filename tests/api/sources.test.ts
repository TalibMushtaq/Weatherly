import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/weather/[locationKey]/sources/route";
import * as weatherService from "@/lib/weather/service";
import * as queries from "@/lib/db/queries";
import { resetConfigForTests } from "@/lib/config/env";
import { resetRateLimitForTests } from "@/lib/http/rate-limit";

vi.mock("@/lib/weather/service", () => ({
  getSourceData: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  locationExists: vi.fn(),
}));

const SOURCE_DATA = {
  locationKey: "tokyo-jp",
  fetchedAt: "2026-11-13T00:00:00.000Z",
  nextRefreshAt: null,
  mergedValues: {} as never,
  providers: [],
  mergeStrategies: {},
};

function params(locationKey: string) {
  return { params: Promise.resolve({ locationKey }) };
}

describe("GET /api/weather/[locationKey]/sources", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("RATE_LIMIT_ENABLED", "false");
    resetConfigForTests();
    resetRateLimitForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetConfigForTests();
  });

  it("returns telemetry when cache data exists", async () => {
    vi.mocked(queries.locationExists).mockResolvedValue(true);
    vi.mocked(weatherService.getSourceData).mockResolvedValue(SOURCE_DATA);

    const response = await GET(
      new NextRequest("http://localhost/api/weather/tokyo-jp/sources"),
      params("tokyo-jp")
    );

    expect(response.status).toBe(200);
    expect((await response.json()).locationKey).toBe("tokyo-jp");
  });

  it("distinguishes an unknown location from a missing cache row", async () => {
    vi.mocked(queries.locationExists).mockResolvedValue(false);

    const unknown = await GET(
      new NextRequest("http://localhost/api/weather/nowhere-xx/sources"),
      params("nowhere-xx")
    );
    expect(unknown.status).toBe(404);
    expect((await unknown.json()).error.code).toBe("LOCATION_NOT_FOUND");

    vi.mocked(queries.locationExists).mockResolvedValue(true);
    vi.mocked(weatherService.getSourceData).mockResolvedValue(null);

    const noData = await GET(
      new NextRequest("http://localhost/api/weather/tokyo-jp/sources"),
      params("tokyo-jp")
    );
    expect(noData.status).toBe(404);
    expect((await noData.json()).error.code).toBe("NO_DATA");
  });
});
