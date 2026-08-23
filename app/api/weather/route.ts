import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import * as weatherService from "@/lib/weather/service";

const locationSchema = z.object({
  location: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, "Invalid location key"),
});

// Keeps the handler at pure orchestration; shape per implementation plan §27
function toWeatherResponse(
  w: Awaited<ReturnType<typeof weatherService.getWeather>>,
  key: string
) {
  return {
    location: { key, name: w.location.name, country: w.location.country },
    current: w.current,
    daily: w.daily,
    fetchedAt: w.fetchedAt,
    confidence: w.confidence,
    sources: w.sources,
    cache: w.cache,
  };
}

export async function GET(request: NextRequest) {
  const parsed = locationSchema.safeParse({ location: request.nextUrl.searchParams.get("location") });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_REQUEST", message: parsed.error.issues[0].message } },
      { status: 400 }
    );
  }

  // Activation is owned by routes only; calling it inside getWeather would inflate request_count
  if (!weatherService.activateLocation(parsed.data.location)) {
    return NextResponse.json(
      { error: { code: "LOCATION_NOT_FOUND", message: "Unknown location" } },
      { status: 404 }
    );
  }

  try {
    const w = await weatherService.getWeather(parsed.data.location);
    return NextResponse.json(toWeatherResponse(w, parsed.data.location));
  } catch (err) {
    // The cache layer's only distinguishable failure mode is total provider failure
    if (err instanceof Error && err.message === "Failed to fetch weather data") {
      return NextResponse.json(
        { error: { code: "WEATHER_UNAVAILABLE", message: "Weather data is temporarily unavailable" } },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 }
    );
  }
}
