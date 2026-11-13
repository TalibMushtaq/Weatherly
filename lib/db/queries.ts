import { eq, and, or, lte, lt, gte, isNull, isNotNull, desc, sql } from "drizzle-orm";
import { db, pool } from "./client";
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

// For deletes/updates that do not return rows, pg exposes an affected-row count.
function changed(result: { rowCount: number | null }): number {
  return result.rowCount ?? 0;
}

function isUniqueConstraintError(err: unknown): boolean {
  // Drizzle wraps driver errors in DrizzleQueryError, so the Postgres code can be
  // on the cause chain rather than the error itself.
  let current: unknown = err;
  while (typeof current === "object" && current !== null) {
    if ("code" in current && (current as { code?: unknown }).code === "23505") {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

export async function getLocationByKey(locationKey: string): Promise<LocationRow | undefined> {
  const [row] = await db
    .select()
    .from(locations)
    .where(eq(locations.locationKey, locationKey))
    .limit(1);
  return row;
}

export async function locationExists(locationKey: string): Promise<boolean> {
  return (await getLocationByKey(locationKey)) !== undefined;
}

export async function getDueLocations(): Promise<LocationRow[]> {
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
    );
}

export async function getLatestWeatherCache(
  locationId: number
): Promise<WeatherCacheRow | undefined> {
  const [row] = await db
    .select()
    .from(weatherCache)
    .where(eq(weatherCache.locationId, locationId))
    .orderBy(desc(weatherCache.fetchedAt))
    .limit(1);
  return row;
}

// The cache is a single-row-per-location projection; refreshing replaces the
// previous payload instead of accumulating rows that cleanup would have to prune.
export async function upsertWeatherCache(data: WeatherCacheInsert): Promise<WeatherCacheRow> {
  const [row] = await db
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
    .returning();
  return row;
}

export async function insertProviderSnapshot(data: ProviderSnapshotInsert): Promise<void> {
  await db.insert(providerSnapshots).values(data);
}

// The sources endpoint only wants the snapshots that produced the current cache
// row, not a success from a provider that may have been failing for days.
export async function getProviderSnapshotsSince(
  locationId: number,
  sinceISO: string
): Promise<ProviderSnapshotRow[]> {
  return db
    .select()
    .from(providerSnapshots)
    .where(
      and(eq(providerSnapshots.locationId, locationId), gte(providerSnapshots.fetchedAt, sinceISO))
    )
    .orderBy(desc(providerSnapshots.fetchedAt));
}

export async function startRefreshRun(data: RefreshRunInsert): Promise<RefreshRunRow> {
  const [row] = await db.insert(refreshRuns).values(data).returning();
  return row;
}

export async function completeRefreshRun(
  id: number,
  result: {
    completedAt: string;
    providersAttempted: number;
    providersSucceeded: number;
    status: string;
    error?: string;
  }
): Promise<RefreshRunRow> {
  const [row] = await db
    .update(refreshRuns)
    .set({
      completedAt: result.completedAt,
      providersAttempted: result.providersAttempted,
      providersSucceeded: result.providersSucceeded,
      status: result.status,
      error: result.error,
    })
    .where(eq(refreshRuns.id, id))
    .returning();
  return row;
}

/**
 * Acquires the per-location refresh lock encoded by the partial unique index.
 * Returns null when another process already has a run open, so callers can skip
 * instead of racing a second set of provider calls.
 */
export async function acquireRefreshRun(locationId: number): Promise<RefreshRunRow | null> {
  const startedAt = new Date().toISOString();
  const staleLockMinutes = getConfig().refreshLockStaleMinutes;
  const staleBefore = new Date(Date.now() - staleLockMinutes * 60 * 1000).toISOString();

  await db
    .update(refreshRuns)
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
    );

  try {
    const [row] = await db
      .insert(refreshRuns)
      .values({ locationId, startedAt })
      .returning();
    return row;
  } catch (err) {
    if (isUniqueConstraintError(err)) return null;
    throw err;
  }
}

// location_id IS NULL scopes this to worker-level global guard rows; per-location runs must not trigger it.
export async function findInProgressRefreshRun(): Promise<RefreshRunRow | undefined> {
  const intervalHours = getConfig().refreshIntervalHours;
  const twoIntervalAgo = new Date(Date.now() - 2 * intervalHours * 60 * 60 * 1000).toISOString();
  const [row] = await db
    .select()
    .from(refreshRuns)
    .where(
      and(
        isNull(refreshRuns.completedAt),
        isNull(refreshRuns.locationId),
        gte(refreshRuns.startedAt, twoIntervalAgo)
      )
    )
    .orderBy(desc(refreshRuns.startedAt))
    .limit(1);
  return row;
}

export async function listLocations(page: number, pageSize = 200): Promise<LocationRow[]> {
  return db
    .select()
    .from(locations)
    // Postgres sorts NULLs first on DESC; never-requested rows should trail.
    .orderBy(sql`${locations.lastRequestedAt} desc nulls last`)
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

export type HealthSnapshot = {
  locations: number;
  activeLocations: number;
  migrations: number;
  lastRun: RefreshRunRow | undefined;
};

// Cheap read-only probe for /api/health. It deliberately avoids provider calls
// so the endpoint stays fast and does not consume upstream quota.
export async function getHealthSnapshot(): Promise<HealthSnapshot> {
  const counts = await pool.query<{ total: string; active: string }>(
    "select count(*)::int as total, coalesce(sum(case when is_active then 1 else 0 end), 0)::int as active from locations"
  );
  const migrations = await pool.query<{ count: string }>(
    "select count(*)::int as count from drizzle.__drizzle_migrations"
  );
  const [lastRun] = await db
    .select()
    .from(refreshRuns)
    // Health should show a real location refresh, not the worker's global guard row.
    .where(isNotNull(refreshRuns.locationId))
    .orderBy(desc(refreshRuns.startedAt))
    .limit(1);

  return {
    locations: Number(counts.rows[0]?.total ?? 0),
    activeLocations: Number(counts.rows[0]?.active ?? 0),
    migrations: Number(migrations.rows[0]?.count ?? 0),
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
export async function getRefreshRunSummary(sinceISO: string): Promise<RefreshRunSummary> {
  const rows = await db
    .select({
      status: refreshRuns.status,
      startedAt: refreshRuns.startedAt,
      completedAt: refreshRuns.completedAt,
    })
    .from(refreshRuns)
    .where(and(isNotNull(refreshRuns.locationId), gte(refreshRuns.startedAt, sinceISO)));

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
export async function closeStaleRefreshRuns(staleBeforeISO: string): Promise<number> {
  const result = await db
    .update(refreshRuns)
    .set({
      completedAt: new Date().toISOString(),
      status: "failed",
      error: "stale run closed by cleanup",
    })
    .where(and(isNull(refreshRuns.completedAt), lt(refreshRuns.startedAt, staleBeforeISO)));
  return changed(result);
}

// Lets Postgres refresh planner statistics after retention deletes.
export async function optimizeDatabase(): Promise<void> {
  await pool.query("ANALYZE");
}

export async function deactivateStaleLocations(thresholdISO: string): Promise<number> {
  const result = await db
    .update(locations)
    .set({ isActive: false, updatedAt: new Date().toISOString() })
    .where(and(eq(locations.isActive, true), lt(locations.lastRequestedAt, thresholdISO)));
  return changed(result);
}

export async function deleteOldSnapshots(thresholdISO: string): Promise<number> {
  const result = await db
    .delete(providerSnapshots)
    .where(lt(providerSnapshots.fetchedAt, thresholdISO));
  return changed(result);
}

// Retention only removes finished runs; in-progress runs (including guard rows) must survive.
export async function deleteOldRefreshRuns(thresholdISO: string): Promise<number> {
  const result = await db
    .delete(refreshRuns)
    .where(and(lt(refreshRuns.startedAt, thresholdISO), isNotNull(refreshRuns.completedAt)));
  return changed(result);
}
