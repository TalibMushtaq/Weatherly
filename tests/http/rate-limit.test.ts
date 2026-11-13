import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { checkRateLimit, enforceRateLimit, resetRateLimitForTests } from "@/lib/http/rate-limit";
import { resetConfigForTests } from "@/lib/config/env";

function request(ip = "1.2.3.4"): NextRequest {
  return new NextRequest("http://localhost/api/weather", {
    headers: { "x-forwarded-for": ip },
  });
}

describe("rate limiting", () => {
  beforeEach(() => {
    vi.stubEnv("RATE_LIMIT_ENABLED", "true");
    vi.stubEnv("RATE_LIMIT_MAX_REQUESTS", "2");
    vi.stubEnv("RATE_LIMIT_WINDOW_MS", "60000");
    resetConfigForTests();
    resetRateLimitForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetConfigForTests();
    resetRateLimitForTests();
  });

  it("allows exactly the configured budget per key", () => {
    expect(checkRateLimit("weather:1.2.3.4").allowed).toBe(true);
    expect(checkRateLimit("weather:1.2.3.4").allowed).toBe(true);

    const blocked = checkRateLimit("weather:1.2.3.4");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("keeps separate buckets per key", () => {
    checkRateLimit("weather:a");
    checkRateLimit("weather:a");
    expect(checkRateLimit("weather:a").allowed).toBe(false);
    expect(checkRateLimit("weather:b").allowed).toBe(true);
  });

  it("returns a 429 with Retry-After after the budget is exhausted", () => {
    const first = enforceRateLimit(request(), "weather");
    const second = enforceRateLimit(request(), "weather");
    const third = enforceRateLimit(request(), "weather");

    expect(first).toBeNull();
    expect(second).toBeNull();
    expect(third?.status).toBe(429);
    expect(third?.headers.get("Retry-After")).toBeTruthy();
    expect(third?.headers.get("Cache-Control")).toBe("no-store");
  });
});
