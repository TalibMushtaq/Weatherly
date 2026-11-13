import { NextResponse } from "next/server";

/**
 * Shared response helpers keep error envelopes and caching policy consistent
 * across route handlers. Errors are never cached so a client cannot stick to a
 * transient 503/429.
 */
export function apiError(
  code: string,
  message: string,
  status: number,
  headers: Record<string, string> = {}
): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store", ...headers } }
  );
}

export function jsonResponse(
  body: unknown,
  cacheControl: string,
  status = 200,
  headers: Record<string, string> = {}
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": cacheControl, ...headers },
  });
}

export const CACHE_CONTROL = {
  // Weather itself is cached server-side; a short client TTL avoids re-fetching
  // on navigation while still surfacing refreshes promptly.
  weather: "private, max-age=60, stale-while-revalidate=300",
  sources: "private, max-age=30",
  locations: "private, max-age=30",
  // Geocoding results are stable enough to share briefly.
  search: "public, max-age=300, stale-while-revalidate=600",
  locationGuess: "private, max-age=3600",
  reverseGeocode: "private, max-age=86400",
  noStore: "no-store",
} as const;
