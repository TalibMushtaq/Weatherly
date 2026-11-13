import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as reverse } from "@/app/api/locations/reverse/route";
import { GET as guess } from "@/app/api/locations/guess/route";
import * as resolver from "@/lib/locations/resolver";
import { resetConfigForTests } from "@/lib/config/env";
import { resetRateLimitForTests } from "@/lib/http/rate-limit";

vi.mock("@/lib/locations/resolver", () => ({
  resolveCoordinates: vi.fn(),
  resolveIpLocation: vi.fn(),
}));

const CANDIDATE = {
  name: "Mangaluru",
  country: "India",
  countryCode: "IN",
  adminArea: "Karnataka",
  latitude: 12.9141,
  longitude: 74.856,
  timezone: "Asia/Kolkata",
};

describe("location discovery routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("RATE_LIMIT_ENABLED", "false");
    resetConfigForTests();
    resetRateLimitForTests();
    vi.mocked(resolver.resolveCoordinates).mockResolvedValue(CANDIDATE);
    vi.mocked(resolver.resolveIpLocation).mockResolvedValue(CANDIDATE);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetConfigForTests();
  });

  describe("GET /api/locations/reverse", () => {
    it("validates and returns a candidate for GPS coordinates", async () => {
      const response = await reverse(
        new NextRequest(
          "http://localhost/api/locations/reverse?lat=12.9141&lon=74.856&timezone=Asia%2FKolkata"
        )
      );

      expect(response.status).toBe(200);
      expect((await response.json()).name).toBe("Mangaluru");
      expect(resolver.resolveCoordinates).toHaveBeenCalledWith(
        12.9141,
        74.856,
        "Asia/Kolkata"
      );
    });

    it("rejects missing or invalid coordinates", async () => {
      const response = await reverse(
        new NextRequest("http://localhost/api/locations/reverse?lon=74&timezone=UTC")
      );

      expect(response.status).toBe(400);
      expect(resolver.resolveCoordinates).not.toHaveBeenCalled();
    });

    it("maps reverse-geocode failures to 502", async () => {
      vi.mocked(resolver.resolveCoordinates).mockRejectedValue(new Error("down"));

      const response = await reverse(
        new NextRequest(
          "http://localhost/api/locations/reverse?lat=12&lon=74&timezone=Asia%2FKolkata"
        )
      );

      expect(response.status).toBe(502);
      expect((await response.json()).error.code).toBe("PROVIDER_FAILURE");
    });
  });

  describe("GET /api/locations/guess", () => {
    it("uses the forwarded client IP and returns a candidate", async () => {
      const response = await guess(
        new NextRequest("http://localhost/api/locations/guess", {
          headers: { "x-forwarded-for": "8.8.8.8, 10.0.0.1" },
        })
      );

      expect(response.status).toBe(200);
      expect(resolver.resolveIpLocation).toHaveBeenCalledWith("8.8.8.8");
      expect((await response.json()).countryCode).toBe("IN");
    });

    it("maps IP lookup failures to 502", async () => {
      vi.mocked(resolver.resolveIpLocation).mockRejectedValue(new Error("down"));

      const response = await guess(new NextRequest("http://localhost/api/locations/guess"));

      expect(response.status).toBe(502);
      expect((await response.json()).error.code).toBe("PROVIDER_FAILURE");
    });
  });
});
