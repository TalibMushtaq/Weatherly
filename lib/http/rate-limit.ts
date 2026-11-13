import type { NextRequest } from "next/server";
import type { NextResponse } from "next/server";
import { getConfig } from "@/lib/config/env";
import { clientIpFromHeaders } from "./client-ip";
import { apiError } from "./responses";

type Bucket = {
  count: number;
  resetAt: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

// Per-process fixed window. A single Next instance is the supported deployment;
// a reverse proxy should enforce limits when running multiple instances.
export function checkRateLimit(
  key: string,
  limit = getConfig().rateLimitMaxRequests,
  windowMs = getConfig().rateLimitWindowMs
): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;

  // Opportunistically drop expired keys so a long-lived process cannot grow
  // this map one IP at a time forever.
  if (buckets.size > 5_000 && now - lastSweep > windowMs) {
    lastSweep = now;
    for (const [bucketKey, value] of buckets) {
      if (value.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const remaining = Math.max(0, limit - bucket.count);
  return {
    allowed: bucket.count <= limit,
    limit,
    remaining,
    resetAt: bucket.resetAt,
  };
}

export function resetRateLimitForTests(): void {
  buckets.clear();
  lastSweep = 0;
}

/** Returns a 429 response when the caller exceeded the scope's budget, else null. */
export function enforceRateLimit(request: NextRequest, scope: string): NextResponse | null {
  const config = getConfig();
  if (!config.rateLimitEnabled) return null;

  const result = checkRateLimit(`${scope}:${clientIpFromHeaders(request.headers)}`);
  if (result.allowed) return null;

  const retryAfterSeconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return apiError("RATE_LIMITED", "Too many requests, try again shortly", 429, {
    "Retry-After": String(retryAfterSeconds),
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": "0",
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  });
}
