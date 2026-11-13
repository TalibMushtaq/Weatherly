"use client";

/**
 * Small browser-side TTL cache with in-flight request dedupe. It complements
 * HTTP Cache-Control: navigations and repeated UI reads hit memory immediately,
 * while the server remains the source of truth after the TTL expires.
 */
type Entry = {
  value: unknown;
  expiresAt: number;
};

export class ClientCache {
  private maxEntries: number;
  private cache = new Map<string, Entry>();
  private inFlight = new Map<string, Promise<unknown>>();

  constructor(maxEntries = 120) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key);
      return undefined;
    }
    // Refresh recency.
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    if (this.cache.size >= this.maxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  /** Delete every key with the supplied prefix (e.g. invalidate one location). */
  invalidatePrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  clear(): void {
    this.cache.clear();
    this.inFlight.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  async fetch<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>
  ): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== undefined) return cached;

    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;

    const request = fetcher()
      .then((value) => {
        this.set(key, value, ttlMs);
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, request);
    return request;
  }
}

export const apiCache = new ClientCache(120);

export const API_TTL = {
  weather: 60_000,
  sources: 30_000,
  search: 5 * 60_000,
  reverse: 24 * 60 * 60_000,
  guess: 60 * 60_000,
} as const;

export function clearApiCacheForTests(): void {
  apiCache.clear();
}
