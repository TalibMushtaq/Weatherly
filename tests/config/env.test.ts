import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { getConfig, resetConfigForTests } from "@/lib/config/env";

describe("getConfig", () => {
  beforeEach(() => {
    resetConfigForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetConfigForTests();
  });

  it("provides defaults when optional env vars are absent", () => {
    const config = getConfig();

    expect(config.refreshIntervalHours).toBe(6);
    expect(config.cacheFreshnessHours).toBe(6);
    expect(config.refreshLockStaleMinutes).toBe(15);
    expect(config.providerRetryAttempts).toBe(1);
    expect(config.memoryCacheMaxSize).toBe(100);
  });

  it("parses booleans and numbers from env strings", () => {
    vi.stubEnv("OPENWEATHER_ENABLED", "true");
    vi.stubEnv("OPEN_METEO_ENABLED", "false");
    vi.stubEnv("WEATHER_REFRESH_INTERVAL_HOURS", "12");
    resetConfigForTests();

    const config = getConfig();

    expect(config.openweatherEnabled).toBe(true);
    expect(config.openMeteoEnabled).toBe(false);
    expect(config.refreshIntervalHours).toBe(12);
  });

  it("throws on out-of-range values instead of silently defaulting", () => {
    vi.stubEnv("REFRESH_JITTER_MINUTES", "-1");
    resetConfigForTests();

    expect(() => getConfig()).toThrow();
  });

  it("throws on malformed booleans", () => {
    vi.stubEnv("OPENWEATHER_ENABLED", "yes");
    resetConfigForTests();

    expect(() => getConfig()).toThrow();
  });
});
