import { NextRequest } from "next/server";
import { z } from "zod";
import { resolveLocation } from "@/lib/locations/resolver";
import { toLocationKey } from "@/lib/locations/normalize";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { enforceRateLimit } from "@/lib/http/rate-limit";

const searchSchema = z.object({
  q: z.string().min(2, "Query must be at least 2 characters").max(100, "Query must be at most 100 characters"),
});

export async function GET(request: NextRequest) {
  const limited = enforceRateLimit(request, "search");
  if (limited) return limited;

  const { searchParams } = request.nextUrl;
  const parsed = searchSchema.safeParse({ q: searchParams.get("q") });

  if (!parsed.success) {
    return apiError("INVALID_REQUEST", parsed.error.issues[0].message, 400);
  }

  try {
    const candidates = await resolveLocation(parsed.data.q);
    const results = candidates.map((c) => ({
      ...c,
      // Pass the geocoding id so the key returned here matches the key the
      // create endpoint will persist (non-Latin names need it as a fallback).
      locationKey: toLocationKey(c.name, c.countryCode, c.id),
    }));
    return jsonResponse(results, CACHE_CONTROL.search);
  } catch {
    return apiError("PROVIDER_FAILURE", "Location search is temporarily unavailable", 502);
  }
}
