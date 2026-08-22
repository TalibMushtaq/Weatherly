import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { locations } from "@/lib/db/schema";
import type { LocationCandidate } from "@/lib/locations/resolver";
import { toLocationKey } from "@/lib/locations/normalize";

export function resolveAndCreateLocation(candidate: LocationCandidate): { id: number; locationKey: string } {
  const locationKey = toLocationKey(candidate.name, candidate.countryCode);
  const now = new Date().toISOString();

  const existing = db
    .select()
    .from(locations)
    .where(eq(locations.locationKey, locationKey))
    .get();

  if (existing) {
    const updated = db
      .update(locations)
      .set({
        name: candidate.name,
        country: candidate.country,
        countryCode: candidate.countryCode,
        latitude: candidate.latitude,
        longitude: candidate.longitude,
        timezone: candidate.timezone,
        updatedAt: now,
      })
      .where(eq(locations.id, existing.id))
      .returning()
      .get();
    return { id: updated.id, locationKey: updated.locationKey };
  }

  const inserted = db
    .insert(locations)
    .values({
      locationKey,
      name: candidate.name,
      country: candidate.country,
      countryCode: candidate.countryCode,
      latitude: candidate.latitude,
      longitude: candidate.longitude,
      timezone: candidate.timezone,
      isActive: true,
      lastRequestedAt: now,
      requestCount: 1,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();

  return { id: inserted.id, locationKey: inserted.locationKey };
}

export function activateLocation(locationKey: string): { id: number; locationKey: string } | null {
  const now = new Date().toISOString();
  const existing = db
    .select()
    .from(locations)
    .where(eq(locations.locationKey, locationKey))
    .get();

  if (!existing) {
    return null;
  }

  const updated = db
    .update(locations)
    .set({
      isActive: true,
      lastRequestedAt: now,
      requestCount: existing.requestCount + 1,
      updatedAt: now,
    })
    .where(eq(locations.id, existing.id))
    .returning()
    .get();

  return { id: updated.id, locationKey: updated.locationKey };
}
