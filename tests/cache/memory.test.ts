import { describe, it, expect, vi, afterEach } from "vitest";
import { LRUCache } from "@/lib/cache/memory";

describe("LRUCache", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("set then get returns the value", () => {
    const cache = new LRUCache<string>(5);
    cache.set("a", "1");
    expect(cache.get("a")).toBe("1");
  });

  it("get on a missing key returns undefined", () => {
    const cache = new LRUCache<string>(5);
    expect(cache.get("missing")).toBeUndefined();
  });

  it("evicts the oldest key when exceeding max size", () => {
    const cache = new LRUCache<string>(2);
    cache.set("a", "1");
    cache.set("b", "2");
    cache.set("c", "3");
    
    expect(cache.size).toBe(2);
    expect(cache.get("a")).toBeUndefined(); // a was evicted
    expect(cache.get("b")).toBe("2");
    expect(cache.get("c")).toBe("3");
  });

  it("promotes accessed keys to MRU", () => {
    const cache = new LRUCache<string>(2);
    cache.set("a", "1");
    cache.set("b", "2");
    
    // Access a to make it MRU
    cache.get("a");
    
    // Add c, which should evict b (the new LRU)
    cache.set("c", "3");
    
    expect(cache.size).toBe(2);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe("1");
    expect(cache.get("c")).toBe("3");
  });

  it("expires entries using the per-entry TTL", () => {
    vi.useFakeTimers();
    const cache = new LRUCache<string>(2, 1_000);
    cache.set("a", "1");

    expect(cache.get("a")).toBe("1");
    vi.advanceTimersByTime(1_001);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.stats().expirations).toBe(1);
  });

  it("tracks hit and miss statistics", () => {
    const cache = new LRUCache<string>(2);
    cache.set("a", "1");
    cache.get("a");
    cache.get("missing");

    expect(cache.stats()).toMatchObject({ hits: 1, misses: 1, size: 1, maxSize: 2 });
  });
});
