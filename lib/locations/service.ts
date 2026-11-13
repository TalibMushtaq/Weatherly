import { eq, sql } from "drizzle-orm";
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

export async function resolveAndCreateLocation(
  candidate: LocationCandidate
): Promise<LocationRegistration> {
  const now = new Date().toISOString();

  // Read-then-write in one transaction prevents two concurrent POSTs for the
  // same city from racing the unique location_key index into a 500.
  return db.transaction(async (tx) => {
    const baseKey = toLocationKey(candidate.name, candidate.countryCode, candidate.id);
    let locationKey = baseKey;

    const [firstMatch] = await tx
      .select()
      .from(locations)
      .where(eq(locations.locationKey, locationKey))
      .limit(1);
    let existing = firstMatch;

    if (existing && candidate.id !== undefined && coordinatesDiffer(existing, candidate)) {
      locationKey = `${baseKey}-${candidate.id}`;
      const [collisionMatch] = await tx
        .select()
        .from(locations)
        .where(eq(locations.locationKey, locationKey))
        .limit(1);
      existing = collisionMatch;
    }

    if (existing) {
      const [updated] = await tx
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
        .returning();
      return { id: updated.id, locationKey: updated.locationKey, created: false };
    }

    // Upsert instead of a bare insert so two requests that both missed the read
    // cannot fail each other on the unique location_key index.
    const [inserted] = await tx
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
      .onConflictDoUpdate({
        target: locations.locationKey,
        set: {
          name: candidate.name,
          country: candidate.country,
          countryCode: candidate.countryCode,
          adminArea: candidate.adminArea,
          latitude: candidate.latitude,
          longitude: candidate.longitude,
          timezone: candidate.timezone,
          isActive: true,
          lastRequestedAt: now,
          requestCount: sql`${locations.requestCount} + 1`,
          nextFetchAt: sql`coalesce(${locations.nextFetchAt}, ${now})`,
          updatedAt: now,
        },
      })
      .returning();

    return { id: inserted.id, locationKey: inserted.locationKey, created: true };
  });
}

export async function activateLocation(
  locationKey: string
): Promise<{ id: number; locationKey: string } | null> {
  const now = new Date().toISOString();

  // A single atomic update avoids a read-then-write race on requestCount while
  // keeping the legacy NULL nextFetchAt repair in SQL.
  const [updated] = await db
    .update(locations)
    .set({
      isActive: true,
      lastRequestedAt: now,
      requestCount: sql`${locations.requestCount} + 1`,
      nextFetchAt: sql`coalesce(${locations.nextFetchAt}, ${now})`,
      updatedAt: now,
    })
    .where(eq(locations.locationKey, locationKey))
    .returning();

  return updated ? { id: updated.id, locationKey: updated.locationKey } : null;
}
