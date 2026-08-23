import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listLocations } from "@/lib/db/queries";

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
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
