import { eq, and, lte, gte, isNull, desc } from "drizzle-orm";
import { db } from "./client";
import { locations, weatherCache, providerSnapshots, refreshRuns } from "./schema";
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";

type LocationRow = InferSelectModel<typeof locations>;
type LocationInsert = InferInsertModel<typeof locations>;
type WeatherCacheRow = InferSelectModel<typeof weatherCache>;
type WeatherCacheInsert = InferInsertModel<typeof weatherCache>;
type ProviderSnapshotInsert = InferInsertModel<typeof providerSnapshots>;
type RefreshRunRow = InferSelectModel<typeof refreshRuns>;
type RefreshRunInsert = InferInsertModel<typeof refreshRuns>;

export function getLocationByKey(locationKey: string): LocationRow | undefined {
  return db.select().from(locations).where(eq(locations.locationKey, locationKey)).get();
}

export function upsertLocation(data: LocationInsert): LocationRow {
  const existing = getLocationByKey(data.locationKey);
  if (existing) {
    const updated = db
      .update(locations)
      .set({
        name: data.name,
        country: data.country,
        countryCode: data.countryCode,
        adminArea: data.adminArea,
        latitude: data.latitude,
        longitude: data.longitude,
        timezone: data.timezone,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(locations.id, existing.id))
      .returning()
      .get();
    return updated;
  }
  const now = new Date().toISOString();
  return db
    .insert(locations)
    .values({ ...data, createdAt: now, updatedAt: now })
    .returning()
    .get();
}

export function getDueLocations(): LocationRow[] {
  const now = new Date().toISOString();
  return db
    .select()
    .from(locations)
    .where(and(eq(locations.isActive, true), lte(locations.nextFetchAt, now)))
    .all();
}

export function getLatestWeatherCache(locationId: number): WeatherCacheRow | undefined {
  return db
    .select()
    .from(weatherCache)
    .where(eq(weatherCache.locationId, locationId))
    .orderBy(desc(weatherCache.fetchedAt))
    .limit(1)
    .get();
}

export function insertWeatherCache(data: WeatherCacheInsert): WeatherCacheRow {
  return db.insert(weatherCache).values(data).returning().get();
}

export function insertProviderSnapshot(data: ProviderSnapshotInsert): void {
  db.insert(providerSnapshots).values(data).run();
}

export function startRefreshRun(data: RefreshRunInsert): RefreshRunRow {
  return db.insert(refreshRuns).values(data).returning().get();
}

export function completeRefreshRun(
  id: number,
  result: { completedAt: string; providersAttempted: number; providersSucceeded: number; status: string; error?: string }
): RefreshRunRow {
  return db
    .update(refreshRuns)
    .set({
      completedAt: result.completedAt,
      providersAttempted: result.providersAttempted,
      providersSucceeded: result.providersSucceeded,
      status: result.status,
      error: result.error,
    })
    .where(eq(refreshRuns.id, id))
    .returning()
    .get();
}

export function findInProgressRefreshRun(): RefreshRunRow | undefined {
  const now = new Date();
  const twoIntervalAgo = new Date(now.getTime() - 2 * 6 * 60 * 60 * 1000).toISOString();
  return db
    .select()
    .from(refreshRuns)
    .where(and(isNull(refreshRuns.completedAt), gte(refreshRuns.startedAt, twoIntervalAgo)))
    .orderBy(desc(refreshRuns.startedAt))
    .limit(1)
    .get();
}
