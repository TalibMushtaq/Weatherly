import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/locations/route";
import * as queries from "@/lib/db/queries";
import * as locations from "@/lib/locations/service";
import { resetConfigForTests } from "@/lib/config/env";
import { resetRateLimitForTests } from "@/lib/http/rate-limit";

vi.mock("@/lib/db/queries", () => ({
  listLocations: vi.fn(),
}));

vi.mock("@/lib/locations/service", () => ({
  resolveAndCreateLocation: vi.fn(),
}));

const VALID_BODY = {
  id: 1850147,
  name: "Tokyo",
  country: "Japan",
  countryCode: "JP",
  latitude: 35.6895,
  longitude: 139.6917,
  timezone: "Asia/Tokyo",
};

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/locations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/locations", () => {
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

  it("returns 201 for a new location", async () => {
    vi.mocked(locations.resolveAndCreateLocation).mockResolvedValue({
      id: 1,
      locationKey: "tokyo-jp",
      created: true,
    });

    const response = await POST(post(VALID_BODY));

    expect(response.status).toBe(201);
    expect((await response.json()).locationKey).toBe("tokyo-jp");
  });

  it("returns 200 when the location already exists", async () => {
    vi.mocked(locations.resolveAndCreateLocation).mockResolvedValue({
      id: 1,
      locationKey: "tokyo-jp",
      created: false,
    });

    const response = await POST(post(VALID_BODY));

    expect(response.status).toBe(200);
  });

  it("rejects out-of-range coordinates", async () => {
    const response = await POST(post({ ...VALID_BODY, latitude: 999 }));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_REQUEST");
    expect(locations.resolveAndCreateLocation).not.toHaveBeenCalled();
  });

  it("rejects an invalid timezone", async () => {
    const response = await POST(post({ ...VALID_BODY, timezone: "Mars/Olympus" }));

    expect(response.status).toBe(400);
  });

  it("lists locations with private caching", async () => {
    vi.mocked(queries.listLocations).mockResolvedValue([
      {
        id: 1,
        locationKey: "tokyo-jp",
        name: "Tokyo",
        country: "Japan",
        countryCode: "JP",
        adminArea: "Tokyo",
        isActive: true,
        lastRequestedAt: null,
        lastFetchedAt: null,
        nextFetchAt: null,
        requestCount: 0,
      } as never,
    ]);

    const response = await GET(new NextRequest("http://localhost/api/locations?page=1"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("private");
    expect((await response.json())[0].locationKey).toBe("tokyo-jp");
  });
});
