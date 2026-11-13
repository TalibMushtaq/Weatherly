import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ApiError, createLocation, getSources, getWeather, searchLocations } from "@/lib/client/api";
import { clearApiCacheForTests } from "@/lib/client/cache";

const WEATHER = { location: { key: "tokyo-jp" }, schemaVersion: 2 };

describe("client API", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  beforeEach(() => {
    clearApiCacheForTests();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => WEATHER,
    });
  });

  it("encodes the location key and returns the typed payload", async () => {
    const result = await getWeather("new york-us");
    expect(result).toEqual(WEATHER);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/weather?location=new%20york-us",
      { signal: undefined }
    );
  });

  it("serves repeated reads from the client cache", async () => {
    await getWeather("tokyo-jp");
    await getWeather("tokyo-jp");

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("normalizes an error envelope into ApiError", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: { code: "LOCATION_NOT_FOUND", message: "Unknown location" } }),
    });

    const error = await getWeather("nowhere-xx").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("LOCATION_NOT_FOUND");
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("Unknown location");
  });

  it("falls back to status metadata for a non-JSON error body", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error("not json");
      },
    });

    const error = await getSources("tokyo-jp").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("HTTP_ERROR");
    expect((error as ApiError).status).toBe(502);
  });

  it("posts the candidate as JSON when creating a location", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 1, locationKey: "tokyo-jp", created: true }),
    });

    const candidate = {
      name: "Tokyo",
      country: "Japan",
      countryCode: "JP",
      latitude: 35.68,
      longitude: 139.69,
      timezone: "Asia/Tokyo",
    };
    const result = await createLocation(candidate);

    expect(result).toEqual({ id: 1, locationKey: "tokyo-jp", created: true });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/locations",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(candidate),
      })
    );
  });

  it("encodes search queries", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    await searchLocations("new york");
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/locations/search?q=new%20york",
      { signal: undefined }
    );
  });
});
