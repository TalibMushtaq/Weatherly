import { NextRequest } from "next/server";
import { z } from "zod";
import * as weatherService from "@/lib/weather/service";
import { toWeatherResponse } from "@/lib/weather/contract";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { enforceRateLimit } from "@/lib/http/rate-limit";
import { logger } from "@/lib/log/logger";

const locationSchema = z.object({
  location: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, "Invalid location key"),
});

export async function GET(request: NextRequest) {
  const limited = enforceRateLimit(request, "weather");
  if (limited) return limited;

  const parsed = locationSchema.safeParse({ location: request.nextUrl.searchParams.get("location") });

  if (!parsed.success) {
    return apiError("INVALID_REQUEST", parsed.error.issues[0].message, 400);
  }

  // Activation is owned by routes only; calling it inside getWeather would inflate request_count
  if (!(await weatherService.activateLocation(parsed.data.location))) {
    return apiError("LOCATION_NOT_FOUND", "Unknown location", 404);
  }

  try {
    const w = await weatherService.getWeather(parsed.data.location);
    return jsonResponse(toWeatherResponse(w, parsed.data.location), CACHE_CONTROL.weather);
  } catch (err) {
    // The cache layer's only distinguishable failure mode is total provider failure
    if (err instanceof Error && err.message === "Failed to fetch weather data") {
      return apiError(
        "WEATHER_UNAVAILABLE",
        "Weather data is temporarily unavailable",
        503
      );
    }
    logger.error("api.weather.failed", { location: parsed.data.location }, err);
    return apiError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
