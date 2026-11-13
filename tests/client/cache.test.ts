import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ClientCache, clearApiCacheForTests } from "@/lib/client/cache";

describe("ClientCache", () => {
  beforeEach(() => {
    clearApiCacheForTests();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns cached values until the TTL expires", () => {
    const cache = new ClientCache();
    cache.set("x", { value: 1 }, 1_000);

    expect(cache.get("x")).toEqual({ value: 1 });
    vi.advanceTimersByTime(1_001);
    expect(cache.get("x")).toBeUndefined();
  });

  it("dedupes concurrent requests for the same key", async () => {
    const cache = new ClientCache();
    let resolve!: (value: string) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<string>((done) => {
          resolve = done;
        })
    );

    const first = cache.fetch("weather:1", 60_000, fetcher);
    const second = cache.fetch("weather:1", 60_000, fetcher);
    resolve("payload");

    await expect(first).resolves.toBe("payload");
    await expect(second).resolves.toBe("payload");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(cache.get("weather:1")).toBe("payload");
  });

  it("invalidates a prefix without touching other entries", () => {
    const cache = new ClientCache();
    cache.set("weather:a", 1, 60_000);
    cache.set("sources:a", 2, 60_000);
    cache.set("weather:b", 3, 60_000);

    cache.invalidatePrefix("weather:");

    expect(cache.get("weather:a")).toBeUndefined();
    expect(cache.get("sources:a")).toBe(2);
    expect(cache.get("weather:b")).toBeUndefined();
  });
});
