import { describe, it, expect, vi, beforeEach } from "vitest";
import { getWeather, getWeatherWithStatus, invalidate } from "@/lib/cache/service";
import { weatherMemoryCache } from "@/lib/cache/memory";
import * as collector from "@/lib/weather/collector";
import * as queries from "@/lib/db/queries";
import { CURRENT_SCHEMA_VERSION } from "@/lib/weather/types";

vi.mock("@/lib/weather/collector", () => ({
  refresh: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  getLocationByKey: vi.fn(),
  getLatestWeatherCache: vi.fn(),
}));

describe("cache service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    weatherMemoryCache.delete("weather:tokyo-jp");
  });

  const mockLocation = { id: 1, locationKey: "tokyo-jp" };
  const freshTime = new Date().toISOString();
  const staleTime = new Date(Date.now() - 10 * 3_600_000).toISOString(); // 10 hours ago

  const mockWeather = {
    location: mockLocation,
    fetchedAt: freshTime,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };

  it("invalidate clears the memory cache for a location", async () => {
    weatherMemoryCache.set("weather:tokyo-jp", mockWeather as any);

    invalidate("tokyo-jp");

    expect(weatherMemoryCache.get("weather:tokyo-jp")).toBeUndefined();
  });

  it("memory cache has fresh data -> returns immediately, refresh never called", async () => {
    weatherMemoryCache.set("weather:tokyo-jp", mockWeather as any);

    const result = await getWeather("tokyo-jp");

    expect(result).toEqual(mockWeather);
    expect(collector.refresh).not.toHaveBeenCalled();
    expect(queries.getLatestWeatherCache).not.toHaveBeenCalled();
  });

  it("memory miss, SQLite fresh -> returns data, refresh never called, memory populated", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: JSON.stringify(mockWeather),
      fetchedAt: freshTime,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    } as any);

    const result = await getWeather("tokyo-jp");

    expect(result).toEqual(mockWeather);
    expect(collector.refresh).not.toHaveBeenCalled();
    expect(weatherMemoryCache.get("weather:tokyo-jp")).toEqual(mockWeather);
  });

  it("SQLite stale -> returns stale data, refresh called once in background", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    const staleWeather = { ...mockWeather, fetchedAt: staleTime };
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: JSON.stringify(staleWeather),
      fetchedAt: staleTime,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    } as any);
    vi.mocked(collector.refresh).mockResolvedValue();

    const result = await getWeather("tokyo-jp");

    expect(result).toEqual(staleWeather);
    expect(collector.refresh).toHaveBeenCalledTimes(1);
    expect(collector.refresh).toHaveBeenCalledWith("tokyo-jp");
  });

  it("20 concurrent calls, empty cache -> refresh called exactly once (single-flight)", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    
    // First call returns miss, subsequent calls return the refreshed data
    let callCount = 0;
    vi.mocked(queries.getLatestWeatherCache).mockImplementation(async () => {
      callCount++;
      if (callCount <= 20) {
        return undefined; // simulate miss on initial checks
      }
      return {
        normalizedData: JSON.stringify(mockWeather),
        fetchedAt: freshTime,
        schemaVersion: CURRENT_SCHEMA_VERSION,
      } as any;
    });

    let refreshResolver: () => void;
    const refreshPromise = new Promise<void>((resolve) => {
      refreshResolver = resolve;
    });
    vi.mocked(collector.refresh).mockReturnValue(refreshPromise);

    const promises = Array.from({ length: 20 }, () => getWeather("tokyo-jp"));
    
    // Let the event loop settle so all getWeather calls hit the single-flight logic
    await new Promise(resolve => setTimeout(resolve, 10));
    
    refreshResolver!();
    
    const results = await Promise.all(promises);

    expect(collector.refresh).toHaveBeenCalledTimes(1);
    expect(results[0]).toEqual(mockWeather);
    expect(results).toHaveLength(20);
  });

  it("SQLite row has old schema_version -> treated as miss, refresh called", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    
    let callCount = 0;
    vi.mocked(queries.getLatestWeatherCache).mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return {
          normalizedData: JSON.stringify(mockWeather),
          fetchedAt: freshTime,
          schemaVersion: CURRENT_SCHEMA_VERSION - 1, // old schema
        } as any;
      }
      return {
        normalizedData: JSON.stringify(mockWeather),
        fetchedAt: freshTime,
        schemaVersion: CURRENT_SCHEMA_VERSION, // new schema
      } as any;
    });
    vi.mocked(collector.refresh).mockResolvedValue();

    const result = await getWeather("tokyo-jp");

    expect(result).toEqual(mockWeather);
    expect(collector.refresh).toHaveBeenCalledTimes(1);
  });

  it("SQLite row has old schema_version and refresh fails -> serves stale payload", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: JSON.stringify(mockWeather),
      fetchedAt: freshTime,
      expiresAt: freshTime,
      schemaVersion: CURRENT_SCHEMA_VERSION - 1,
    } as any);
    vi.mocked(collector.refresh).mockRejectedValue(new Error("providers down"));

    const result = await getWeatherWithStatus("tokyo-jp");

    expect(result.weather).toEqual(mockWeather);
    expect(result.cacheStatus).toBe("stale");
  });

  it("corrupt JSON plus refresh failure -> does not crash the route", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: "{not-json",
      fetchedAt: freshTime,
      expiresAt: freshTime,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    } as any);
    vi.mocked(collector.refresh).mockRejectedValue(new Error("providers down"));

    await expect(getWeather("tokyo-jp")).rejects.toThrow("providers down");
  });

  it("uses expiresAt rather than fetchedAt for freshness", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    const future = new Date(Date.now() + 3_600_000).toISOString();
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: JSON.stringify({ ...mockWeather, fetchedAt: staleTime }),
      fetchedAt: staleTime,
      expiresAt: future,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    } as any);

    const result = await getWeatherWithStatus("tokyo-jp");

    expect(result.cacheStatus).toBe("fresh");
    expect(collector.refresh).not.toHaveBeenCalled();
  });

  it("Location not found -> throws", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(undefined);

    await expect(getWeather("invalid")).rejects.toThrow("Location not found");
  });

  it("getWeatherWithStatus: SQLite fresh -> cacheStatus 'fresh'", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: JSON.stringify(mockWeather),
      fetchedAt: freshTime,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    } as any);

    const result = await getWeatherWithStatus("tokyo-jp");

    expect(result.weather).toEqual(mockWeather);
    expect(result.cacheStatus).toBe("fresh");
    expect(collector.refresh).not.toHaveBeenCalled();
  });

  it("getWeatherWithStatus: SQLite stale -> cacheStatus 'stale'", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);
    const staleWeather = { ...mockWeather, fetchedAt: staleTime };
    vi.mocked(queries.getLatestWeatherCache).mockResolvedValue({
      normalizedData: JSON.stringify(staleWeather),
      fetchedAt: staleTime,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    } as any);
    vi.mocked(collector.refresh).mockResolvedValue();

    const result = await getWeatherWithStatus("tokyo-jp");

    expect(result.weather).toEqual(staleWeather);
    expect(result.cacheStatus).toBe("stale");
    expect(collector.refresh).toHaveBeenCalledTimes(1);
  });

  it("getWeatherWithStatus: missing row, refresh succeeds -> cacheStatus 'fresh'", async () => {
    vi.mocked(queries.getLocationByKey).mockResolvedValue(mockLocation as any);

    let callCount = 0;
    vi.mocked(queries.getLatestWeatherCache).mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return undefined;
      }
      return {
        normalizedData: JSON.stringify(mockWeather),
        fetchedAt: freshTime,
        schemaVersion: CURRENT_SCHEMA_VERSION,
      } as any;
    });
    vi.mocked(collector.refresh).mockResolvedValue();

    const result = await getWeatherWithStatus("tokyo-jp");

    expect(result.weather).toEqual(mockWeather);
    expect(result.cacheStatus).toBe("fresh");
    expect(collector.refresh).toHaveBeenCalledTimes(1);
  });
});
