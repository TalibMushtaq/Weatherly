import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { locations } from "@/lib/db/schema";
import type { LocationCandidate, LocationRegistration } from "@/lib/locations/types";
import { toLocationKey } from "@/lib/locations/normalize";

// Same name + country can legitimately appear in different regions (e.g. many
// US Springfields). Coordinates within this distance are treated as the same
// place; beyond it the geocoding id is appended to keep both rows addressable.
const COLLISION_DISTANCE_DEGREES = 0.5;

function coordinatesDiffer(
  existing: { latitude: number; longitude: number },
  candidate: LocationCandidate
): boolean {
  return (
    Math.abs(existing.latitude - candidate.latitude) > COLLISION_DISTANCE_DEGREES ||
    Math.abs(existing.longitude - candidate.longitude) > COLLISION_DISTANCE_DEGREES
  );
}

export function resolveAndCreateLocation(candidate: LocationCandidate): LocationRegistration {
  const now = new Date().toISOString();

  // Read-then-write in one transaction prevents two concurrent POSTs for the
  // same city from racing the unique location_key index into a 500.
  return db.transaction((tx) => {
    const baseKey = toLocationKey(candidate.name, candidate.countryCode, candidate.id);
    let locationKey = baseKey;

    let existing = tx
      .select()
      .from(locations)
      .where(eq(locations.locationKey, locationKey))
      .get();

    if (existing && candidate.id !== undefined && coordinatesDiffer(existing, candidate)) {
      locationKey = `${baseKey}-${candidate.id}`;
      existing = tx
        .select()
        .from(locations)
        .where(eq(locations.locationKey, locationKey))
        .get();
    }

    if (existing) {
      const updated = tx
        .update(locations)
        .set({
          name: candidate.name,
          country: candidate.country,
          countryCode: candidate.countryCode,
          adminArea: candidate.adminArea ?? existing.adminArea,
          latitude: candidate.latitude,
          longitude: candidate.longitude,
          timezone: candidate.timezone,
          isActive: true,
          // Re-adding a saved city should count as a request, matching what the
          // weather endpoint does when it reactivates an existing row.
          lastRequestedAt: now,
          requestCount: existing.requestCount + 1,
          // Never-fetched rows created before this change may still be NULL;
          // make them immediately eligible for the worker.
          nextFetchAt: existing.nextFetchAt ?? now,
          updatedAt: now,
        })
        .where(eq(locations.id, existing.id))
        .returning()
        .get();
      return { id: updated.id, locationKey: updated.locationKey, created: false };
    }

    const inserted = tx
      .insert(locations)
      .values({
        locationKey,
        name: candidate.name,
        country: candidate.country,
        countryCode: candidate.countryCode,
        adminArea: candidate.adminArea,
        latitude: candidate.latitude,
        longitude: candidate.longitude,
        timezone: candidate.timezone,
        isActive: true,
        lastRequestedAt: now,
        // Set now, not NULL: the worker's due query must be able to see a
        // location that has never completed a refresh.
        nextFetchAt: now,
        requestCount: 1,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    return { id: inserted.id, locationKey: inserted.locationKey, created: true };
  });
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
      // Legacy rows may predate the nextFetchAt initialization.
      nextFetchAt: existing.nextFetchAt ?? now,
      updatedAt: now,
    })
    .where(eq(locations.id, existing.id))
    .returning()
    .get();

  return { id: updated.id, locationKey: updated.locationKey };
}
