import type { NormalizedWeather } from "@/lib/weather/types";
import { getConfig } from "@/lib/config/env";

type Entry<V> = {
  value: V;
  expiresAt: number;
};

export class LRUCache<V> {
  private maxSize: number;
  private defaultTtlMs: number;
  private cache: Map<string, Entry<V>>;
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private expirations = 0;

  constructor(maxSize: number, defaultTtlMs = Number.POSITIVE_INFINITY) {
    this.maxSize = maxSize;
    this.defaultTtlMs = defaultTtlMs;
    this.cache = new Map();
  }

  get(key: string): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key);
      this.expirations += 1;
      this.misses += 1;
      return undefined;
    }

    // Move to end to mark as MRU
    this.cache.delete(key);
    this.cache.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: V, ttlMs = this.defaultTtlMs): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Evict LRU (first item in Map)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
        this.evictions += 1;
      }
    }
    this.cache.set(key, {
      value,
      expiresAt:
        ttlMs === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : Date.now() + ttlMs,
    });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key);
      this.expirations += 1;
      return false;
    }
    return true;
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  stats(): {
    size: number;
    maxSize: number;
    hits: number;
    misses: number;
    evictions: number;
    expirations: number;
  } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      expirations: this.expirations,
    };
  }
}

const config = getConfig();

export const weatherMemoryCache = new LRUCache<NormalizedWeather>(
  config.memoryCacheMaxSize,
  config.cacheFreshnessHours * 3_600_000
);
