import { describe, it, expect } from "vitest";
import { LRUCache } from "@/lib/cache/memory";

describe("LRUCache", () => {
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
});
