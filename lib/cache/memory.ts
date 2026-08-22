import type { NormalizedWeather } from "@/lib/weather/types";

export class LRUCache<V> {
  private maxSize: number;
  private cache: Map<string, V>;

  constructor(maxSize: number) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  get(key: string): V | undefined {
    if (!this.cache.has(key)) {
      return undefined;
    }
    const value = this.cache.get(key)!;
    // Move to end to mark as MRU
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  set(key: string, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Evict LRU (first item in Map)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }
    this.cache.set(key, value);
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  get size(): number {
    return this.cache.size;
  }
}

const MEMORY_CACHE_MAX_SIZE = Number(process.env.MEMORY_CACHE_MAX_SIZE) || 100;

export const weatherMemoryCache = new LRUCache<NormalizedWeather>(MEMORY_CACHE_MAX_SIZE);
