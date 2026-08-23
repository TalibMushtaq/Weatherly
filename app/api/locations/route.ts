import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listLocations } from "@/lib/db/queries";
import { resolveAndCreateLocation } from "@/lib/locations/service";

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

const createSchema = z.object({
  name: z.string().min(1),
  country: z.string().min(1),
  countryCode: z.string().min(2).max(2),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
});

export async function GET(request: NextRequest) {
  const parsed = listSchema.safeParse({ page: request.nextUrl.searchParams.get("page") ?? undefined });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_REQUEST", message: parsed.error.issues[0].message } },
      { status: 400 }
    );
  }

  const rows = listLocations(parsed.data.page);
  return NextResponse.json(
    rows.map((row) => ({
      id: row.id,
      locationKey: row.locationKey,
      name: row.name,
      country: row.country,
      countryCode: row.countryCode,
      isActive: row.isActive,
      lastRequestedAt: row.lastRequestedAt,
      lastFetchedAt: row.lastFetchedAt,
      nextFetchAt: row.nextFetchAt,
      requestCount: row.requestCount,
    }))
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "INVALID_REQUEST", message: parsed.error.issues[0].message } },
        { status: 400 }
      );
    }

    const result = resolveAndCreateLocation(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to create location" } },
      { status: 500 }
    );
  }
}

