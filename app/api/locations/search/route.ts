import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveLocation } from "@/lib/locations/resolver";
import { toLocationKey } from "@/lib/locations/normalize";

const searchSchema = z.object({
  q: z.string().min(2, "Query must be at least 2 characters").max(100, "Query must be at most 100 characters"),
});

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = searchSchema.safeParse({ q: searchParams.get("q") });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_REQUEST", message: parsed.error.issues[0].message } },
      { status: 400 }
    );
  }

  try {
    const candidates = await resolveLocation(parsed.data.q);
    const results = candidates.map((c) => ({
      ...c,
      locationKey: toLocationKey(c.name, c.countryCode),
    }));
    return NextResponse.json(results);
  } catch {
    return NextResponse.json(
      { error: { code: "PROVIDER_FAILURE", message: "Location search is temporarily unavailable" } },
      { status: 502 }
    );
  }
}
