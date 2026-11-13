import { NextRequest } from "next/server";
import { resolveIpLocation } from "@/lib/locations/resolver";
import { clientIpFromHeaders } from "@/lib/http/client-ip";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { enforceRateLimit } from "@/lib/http/rate-limit";

export async function GET(request: NextRequest) {
  const limited = enforceRateLimit(request, "location-guess");
  if (limited) return limited;

  try {
    const candidate = await resolveIpLocation(clientIpFromHeaders(request.headers));
    return jsonResponse(candidate, CACHE_CONTROL.locationGuess);
  } catch {
    return apiError(
      "PROVIDER_FAILURE",
      "Could not determine a location from your network",
      502
    );
  }
}
