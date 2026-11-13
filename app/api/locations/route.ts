import { NextRequest } from "next/server";
import { z } from "zod";
import { listLocations } from "@/lib/db/queries";
import { resolveAndCreateLocation } from "@/lib/locations/service";
import { isValidTimezone } from "@/lib/locations/validation";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { enforceRateLimit } from "@/lib/http/rate-limit";
import { logger } from "@/lib/log/logger";

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

const createSchema = z.object({
  // Optional geocoding id: used to disambiguate same-name cities and to key
  // non-Latin names, which slugify to an empty string.
  id: z.number().int().positive().optional(),
  name: z.string().min(1).max(200),
  country: z.string().min(1).max(200),
  countryCode: z.string().regex(/^[A-Za-z]{2}$/, "Country code must be ISO 3166-1 alpha-2"),
  adminArea: z.string().max(200).optional(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  timezone: z.string().min(1).max(100).refine(isValidTimezone, "Invalid IANA timezone"),
});

export async function GET(request: NextRequest) {
  const limited = enforceRateLimit(request, "locations");
  if (limited) return limited;

  const parsed = listSchema.safeParse({ page: request.nextUrl.searchParams.get("page") ?? undefined });

  if (!parsed.success) {
    return apiError("INVALID_REQUEST", parsed.error.issues[0].message, 400);
  }

  const rows = await listLocations(parsed.data.page);
  return jsonResponse(
    rows.map((row) => ({
      id: row.id,
      locationKey: row.locationKey,
      name: row.name,
      country: row.country,
      countryCode: row.countryCode,
      adminArea: row.adminArea,
      isActive: row.isActive,
      lastRequestedAt: row.lastRequestedAt,
      lastFetchedAt: row.lastFetchedAt,
      nextFetchAt: row.nextFetchAt,
      requestCount: row.requestCount,
    })),
    CACHE_CONTROL.locations
  );
}

export async function POST(request: NextRequest) {
  const limited = enforceRateLimit(request, "locations");
  if (limited) return limited;

  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);

    if (!parsed.success) {
      return apiError("INVALID_REQUEST", parsed.error.issues[0].message, 400);
    }

    const result = await resolveAndCreateLocation(parsed.data);
    return jsonResponse(result, CACHE_CONTROL.noStore, result.created ? 201 : 200);
  } catch (err) {
    logger.error("api.locations.create_failed", {}, err);
    return apiError("INTERNAL_ERROR", "Failed to create location", 500);
  }
}
