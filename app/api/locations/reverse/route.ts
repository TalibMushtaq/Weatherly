import { NextRequest } from "next/server";
import { z } from "zod";
import { resolveCoordinates } from "@/lib/locations/resolver";
import { isValidTimezone } from "@/lib/locations/validation";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { enforceRateLimit } from "@/lib/http/rate-limit";

const coordinate = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === null || value === "" ? undefined : Number(value)),
    z.number().finite().min(min).max(max)
  );

const reverseSchema = z.object({
  lat: coordinate(-90, 90),
  lon: coordinate(-180, 180),
  timezone: z
    .string()
    .min(1)
    .max(100)
    .refine(isValidTimezone, "Invalid IANA timezone"),
});

export async function GET(request: NextRequest) {
  const limited = enforceRateLimit(request, "reverse-geocode");
  if (limited) return limited;

  const parsed = reverseSchema.safeParse({
    lat: request.nextUrl.searchParams.get("lat"),
    lon: request.nextUrl.searchParams.get("lon"),
    timezone: request.nextUrl.searchParams.get("timezone"),
  });

  if (!parsed.success) {
    return apiError("INVALID_REQUEST", parsed.error.issues[0].message, 400);
  }

  try {
    const candidate = await resolveCoordinates(
      parsed.data.lat,
      parsed.data.lon,
      parsed.data.timezone
    );
    return jsonResponse(candidate, CACHE_CONTROL.reverseGeocode);
  } catch {
    return apiError(
      "PROVIDER_FAILURE",
      "Could not resolve coordinates to a city",
      502
    );
  }
}
