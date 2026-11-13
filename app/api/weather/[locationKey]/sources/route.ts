import { NextRequest } from "next/server";
import { z } from "zod";
import { getSourceData } from "@/lib/weather/service";
import { locationExists } from "@/lib/db/queries";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { enforceRateLimit } from "@/lib/http/rate-limit";

const locationKeySchema = z.object({
  locationKey: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, "Invalid location key"),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locationKey: string }> }
) {
  const limited = enforceRateLimit(request, "sources");
  if (limited) return limited;

  const { locationKey } = await params;
  const parsed = locationKeySchema.safeParse({ locationKey });

  if (!parsed.success) {
    return apiError("INVALID_REQUEST", parsed.error.issues[0].message, 400);
  }

  const key = parsed.data.locationKey;

  // Distinguish "city we have never seen" from "known city with no cached
  // weather yet"; they need different client handling.
  if (!(await locationExists(key))) {
    return apiError("LOCATION_NOT_FOUND", "Unknown location", 404);
  }

  const data = await getSourceData(key);

  if (!data) {
    return apiError("NO_DATA", "No cached weather for this location", 404);
  }

  return jsonResponse(data, CACHE_CONTROL.sources);
}
