import { eq, and, or, lte, lt, gte, isNull, isNotNull, desc } from "drizzle-orm";
import { db } from "./client";
import { locations, weatherCache, providerSnapshots, refreshRuns } from "./schema";
import { getConfig } from "@/lib/config/env";
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";

type LocationRow = InferSelectModel<typeof locations>;
type WeatherCacheRow = InferSelectModel<typeof weatherCache>;
type WeatherCacheInsert = InferInsertModel<typeof weatherCache>;
type ProviderSnapshotRow = InferSelectModel<typeof providerSnapshots>;
type ProviderSnapshotInsert = InferInsertModel<typeof providerSnapshots>;
type RefreshRunRow = InferSelectModel<typeof refreshRuns>;
type RefreshRunInsert = InferInsertModel<typeof refreshRuns>;

// A crashed refresh leaves an open run row behind. Reaping it after the
// configured window lets the next refresh proceed instead of blocking forever.
export function getLocationByKey(locationKey: string): LocationRow | undefined {
  return db.select().from(locations).where(eq(locations.locationKey, locationKey)).get();
}

export function locationExists(locationKey: string): boolean {
  return getLocationByKey(locationKey) !== undefined;
}

export function getDueLocations(): LocationRow[] {
  const now = new Date().toISOString();
  // NULL means "never fetched". SQL `NULL <= x` is never true, so without the
  // isNull branch a location whose first refresh failed would never be retried.
  return db
    .select()
    .from(locations)
    .where(
      and(
        eq(locations.isActive, true),
        or(isNull(locations.nextFetchAt), lte(locations.nextFetchAt, now))
      )
    )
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

// The cache is a single-row-per-location projection; refreshing replaces the
// previous payload instead of accumulating rows that cleanup would have to prune.
export function upsertWeatherCache(data: WeatherCacheInsert): WeatherCacheRow {
  return db
    .insert(weatherCache)
    .values(data)
    .onConflictDoUpdate({
      target: weatherCache.locationId,
      set: {
        normalizedData: data.normalizedData,
        schemaVersion: data.schemaVersion,
        fetchedAt: data.fetchedAt,
        expiresAt: data.expiresAt,
        updatedAt: data.updatedAt,
      },
    })
    .returning()
    .get();
}

export function insertProviderSnapshot(data: ProviderSnapshotInsert): void {
  db.insert(providerSnapshots).values(data).run();
}

// The sources endpoint only wants the snapshots that produced the current cache
// row, not a success from a provider that may have been failing for days.
export function getProviderSnapshotsSince(
  locationId: number,
  sinceISO: string
): ProviderSnapshotRow[] {
  return db
    .select()
    .from(providerSnapshots)
    .where(
      and(eq(providerSnapshots.locationId, locationId), gte(providerSnapshots.fetchedAt, sinceISO))
    )
    .orderBy(desc(providerSnapshots.fetchedAt))
    .all();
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

function isUniqueConstraintError(err: unknown): boolean {
  // Drizzle wraps driver errors in DrizzleQueryError, so the SQLite code can be
  // on the cause chain rather than the error itself.
  let current: unknown = err;
  while (typeof current === "object" && current !== null) {
    if (
      "code" in current &&
      String((current as { code?: unknown }).code).startsWith("SQLITE_CONSTRAINT")
    ) {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return err instanceof Error && err.message.includes("UNIQUE constraint failed");
}

/**
 * Acquires the per-location refresh lock encoded by the partial unique index.
 * Returns null when another process already has a run open, so callers can skip
 * instead of racing a second set of provider calls.
 */
export function acquireRefreshRun(locationId: number): RefreshRunRow | null {
  const startedAt = new Date().toISOString();
  const staleLockMinutes = getConfig().refreshLockStaleMinutes;
  const staleBefore = new Date(
    Date.now() - staleLockMinutes * 60 * 1000
  ).toISOString();

  db.update(refreshRuns)
    .set({
      completedAt: startedAt,
      status: "failed",
      error: `stale lock (no completion after ${staleLockMinutes}m)`,
    })
    .where(
      and(
        eq(refreshRuns.locationId, locationId),
        isNull(refreshRuns.completedAt),
        lt(refreshRuns.startedAt, staleBefore)
      )
    )
    .run();

  try {
    return db
      .insert(refreshRuns)
      .values({ locationId, startedAt })
      .returning()
      .get();
  } catch (err) {
    if (isUniqueConstraintError(err)) return null;
    throw err;
  }
}

// location_id IS NULL scopes this to worker-level global guard rows; per-location runs must not trigger it.
export function findInProgressRefreshRun(): RefreshRunRow | undefined {
  const intervalHours = getConfig().refreshIntervalHours;
  const twoIntervalAgo = new Date(Date.now() - 2 * intervalHours * 60 * 60 * 1000).toISOString();
  return db
    .select()
    .from(refreshRuns)
    .where(and(isNull(refreshRuns.completedAt), isNull(refreshRuns.locationId), gte(refreshRuns.startedAt, twoIntervalAgo)))
    .orderBy(desc(refreshRuns.startedAt))
    .limit(1)
    .get();
}

export function listLocations(page: number, pageSize = 200): LocationRow[] {
  return db
    .select()
    .from(locations)
    .orderBy(desc(locations.lastRequestedAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)
    .all();
}

export type HealthSnapshot = {
  locations: number;
  activeLocations: number;
  migrations: number;
  lastRun: RefreshRunRow | undefined;
};

// Cheap read-only probe for /api/health. It deliberately avoids provider calls
// so the endpoint stays fast and does not consume upstream quota.
export function getHealthSnapshot(): HealthSnapshot {
  const client = db.$client;
  const locationCounts = client
    .prepare(
      "select count(*) as total, coalesce(sum(case when is_active = 1 then 1 else 0 end), 0) as active from locations"
    )
    .get() as { total: number; active: number };
  const migrationCount = client
    .prepare("select count(*) as count from __drizzle_migrations")
    .get() as { count: number };
  const lastRun = db
    .select()
    .from(refreshRuns)
    // Health should show a real location refresh, not the worker's global guard row.
    .where(isNotNull(refreshRuns.locationId))
    .orderBy(desc(refreshRuns.startedAt))
    .limit(1)
    .get();

  return {
    locations: locationCounts.total,
    activeLocations: locationCounts.active,
    migrations: migrationCount.count,
    lastRun,
  };
}

export type RefreshRunSummary = {
  total: number;
  completed: number;
  failed: number;
  avgDurationMs: number | null;
};

// Aggregates location refreshes (excluding worker guard rows) for health output.
export function getRefreshRunSummary(sinceISO: string): RefreshRunSummary {
  const rows = db
    .select({
      status: refreshRuns.status,
      startedAt: refreshRuns.startedAt,
      completedAt: refreshRuns.completedAt,
    })
    .from(refreshRuns)
    .where(and(isNotNull(refreshRuns.locationId), gte(refreshRuns.startedAt, sinceISO)))
    .all();

  let completed = 0;
  let failed = 0;
  let durationSum = 0;
  let durationCount = 0;

  for (const row of rows) {
    if (row.status === "completed") completed += 1;
    if (row.status === "failed") failed += 1;
    if (row.completedAt) {
      durationSum += new Date(row.completedAt).getTime() - new Date(row.startedAt).getTime();
      durationCount += 1;
    }
  }

  return {
    total: rows.length,
    completed,
    failed,
    avgDurationMs: durationCount > 0 ? Math.round(durationSum / durationCount) : null,
  };
}

// Closes any open run older than the allowed window, including worker guard
// rows whose process was killed before its finally block ran.
export function closeStaleRefreshRuns(staleBeforeISO: string): number {
  return db
    .update(refreshRuns)
    .set({
      completedAt: new Date().toISOString(),
      status: "failed",
      error: "stale run closed by cleanup",
    })
    .where(and(isNull(refreshRuns.completedAt), lt(refreshRuns.startedAt, staleBeforeISO)))
    .run().changes;
}

// Lets SQLite refresh its query-planner statistics after retention deletes.
export function optimizeDatabase(): void {
  db.$client.pragma("optimize");
}

export function deactivateStaleLocations(thresholdISO: string): number {
  return db
    .update(locations)
    .set({ isActive: false, updatedAt: new Date().toISOString() })
    .where(and(eq(locations.isActive, true), lt(locations.lastRequestedAt, thresholdISO)))
    .run().changes;
}

export function deleteOldSnapshots(thresholdISO: string): number {
  return db
    .delete(providerSnapshots)
    .where(lt(providerSnapshots.fetchedAt, thresholdISO))
    .run().changes;
}

// Retention only removes finished runs; in-progress runs (including guard rows) must survive.
export function deleteOldRefreshRuns(thresholdISO: string): number {
  return db
    .delete(refreshRuns)
    .where(and(lt(refreshRuns.startedAt, thresholdISO), isNotNull(refreshRuns.completedAt)))
    .run().changes;
}
