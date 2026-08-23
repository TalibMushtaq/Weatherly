import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSourceData } from "@/lib/weather/service";

const locationKeySchema = z.object({
  locationKey: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, "Invalid location key"),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locationKey: string }> }
) {
  const { locationKey } = await params;
  const parsed = locationKeySchema.safeParse({ locationKey });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_REQUEST", message: parsed.error.issues[0].message } },
      { status: 400 }
    );
  }

  const data = getSourceData(parsed.data.locationKey);

  if (!data) {
    return NextResponse.json(
      { error: { code: "LOCATION_NOT_FOUND", message: "Unknown location" } },
      { status: 404 }
    );
  }

  return NextResponse.json(data);
}
