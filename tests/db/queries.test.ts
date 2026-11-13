import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

type Db = typeof import("@/lib/db/client")["db"];
type Queries = typeof import("@/lib/db/queries");
type Schema = typeof import("@/lib/db/schema");

let db: Db;
let queries: Queries;
let schema: Schema;
let locationId: number;

function makeLocation(key: string, overrides: Record<string, unknown> = {}) {
  const now = new Date().toISOString();
  return {
    locationKey: key,
    name: key,
    country: "Testland",
    countryCode: "TL",
    latitude: 1,
    longitude: 1,
    timezone: "UTC",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", ":memory:");
  // Re-import after stubbing so lib/db/client opens :memory: instead of data/musim.db
  vi.resetModules();
  const client = await import("@/lib/db/client");
  schema = await import("@/lib/db/schema");
  migrate(client.db, { migrationsFolder: "drizzle" });
  db = client.db;
  queries = await import("@/lib/db/queries");
});

beforeEach(() => {
  db.delete(schema.refreshRuns).run();
  db.delete(schema.providerSnapshots).run();
  db.delete(schema.weatherCache).run();
  db.delete(schema.locations).run();

  const row = db
    .insert(schema.locations)
    .values(makeLocation("base-tl"))
    .returning()
    .get();
  locationId = row.id;
});

describe("getDueLocations", () => {
  it("returns never-fetched and overdue active locations, but not future or inactive ones", () => {
    const now = Date.now();
    db.delete(schema.locations).run();

    db.insert(schema.locations).values(makeLocation("never-tl", { nextFetchAt: null })).run();
    db.insert(schema.locations).values(
      makeLocation("overdue-tl", { nextFetchAt: new Date(now - 60_000).toISOString() })
    ).run();
    db.insert(schema.locations).values(
      makeLocation("future-tl", { nextFetchAt: new Date(now + 60_000).toISOString() })
    ).run();
    db.insert(schema.locations).values(
      makeLocation("inactive-tl", { isActive: false, nextFetchAt: null })
    ).run();

    const due = queries.getDueLocations().map((row) => row.locationKey).sort();

    expect(due).toEqual(["never-tl", "overdue-tl"]);
  });
});

describe("refresh run locking", () => {
  it("allows only one open run per location and releases it on completion", () => {
    const first = queries.acquireRefreshRun(locationId);
    expect(first).not.toBeNull();

    expect(queries.acquireRefreshRun(locationId)).toBeNull();

    queries.completeRefreshRun(first!.id, {
      completedAt: new Date().toISOString(),
      providersAttempted: 1,
      providersSucceeded: 1,
      status: "completed",
    });

    expect(queries.acquireRefreshRun(locationId)).not.toBeNull();
  });

  it("reaps a stale open run so a crashed process cannot block forever", () => {
    const staleStartedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    db.insert(schema.refreshRuns)
      .values({ locationId, startedAt: staleStartedAt })
      .run();

    const acquired = queries.acquireRefreshRun(locationId);

    expect(acquired).not.toBeNull();
    const rows = db.select().from(schema.refreshRuns).all();
    const stale = rows.find((row) => row.startedAt === staleStartedAt);
    expect(stale?.completedAt).not.toBeNull();
    expect(stale?.status).toBe("failed");
  });
});

describe("upsertWeatherCache", () => {
  it("keeps a single row per location and replaces the payload", () => {
    const base = {
      locationId,
      normalizedData: "{\"version\":1}",
      schemaVersion: 1,
      fetchedAt: "2026-08-23T00:00:00.000Z",
      expiresAt: "2026-08-23T06:00:00.000Z",
      createdAt: "2026-08-23T00:00:00.000Z",
      updatedAt: "2026-08-23T00:00:00.000Z",
    };

    queries.upsertWeatherCache(base);
    queries.upsertWeatherCache({
      ...base,
      normalizedData: "{\"version\":2}",
      schemaVersion: 2,
      fetchedAt: "2026-08-23T06:00:00.000Z",
      expiresAt: "2026-08-23T12:00:00.000Z",
      updatedAt: "2026-08-23T06:00:00.000Z",
    });

    const rows = db.select().from(schema.weatherCache).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].schemaVersion).toBe(2);
    expect(rows[0].normalizedData).toContain("\"version\":2");
  });
});

describe("closeStaleRefreshRuns", () => {
  it("closes open runs older than the threshold but leaves recent ones open", () => {
    const now = Date.now();
    const stale = db
      .insert(schema.refreshRuns)
      .values({ locationId, startedAt: new Date(now - 60 * 60 * 1000).toISOString() })
      .returning()
      .get();
    const recent = db
      .insert(schema.refreshRuns)
      .values({ locationId: null, startedAt: new Date(now - 60 * 1000).toISOString() })
      .returning()
      .get();

    const closed = queries.closeStaleRefreshRuns(new Date(now - 30 * 60 * 1000).toISOString());

    expect(closed).toBe(1);
    const staleAfter = db.select().from(schema.refreshRuns).all().find((row) => row.id === stale.id)!;
    const recentAfter = db.select().from(schema.refreshRuns).all().find((row) => row.id === recent.id)!;
    expect(staleAfter.completedAt).not.toBeNull();
    expect(recentAfter.completedAt).toBeNull();
  });
});

describe("getHealthSnapshot", () => {
  it("reports location counts, migration count, and the latest run", () => {
    db.insert(schema.refreshRuns)
      .values({
        locationId,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        status: "completed",
      })
      .run();

    const snapshot = queries.getHealthSnapshot();
    const summary = queries.getRefreshRunSummary(
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    );

    expect(snapshot.locations).toBe(1);
    expect(snapshot.activeLocations).toBe(1);
    expect(snapshot.migrations).toBeGreaterThanOrEqual(3);
    expect(snapshot.lastRun?.status).toBe("completed");
    expect(summary.total).toBe(1);
    expect(summary.completed).toBe(1);
    expect(summary.avgDurationMs).not.toBeNull();
  });
});
