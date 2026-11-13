import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { testDb as db, ensureTestDb, resetTestDb } from "@/tests/helpers/test-db";
import * as schema from "@/lib/db/schema";
import * as queries from "@/lib/db/queries";

vi.mock("@/lib/db/client", async () => {
  const helper = await import("@/tests/helpers/test-db");
  return { db: helper.testDb, pool: helper.testPool };
});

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
  await ensureTestDb();
});

beforeEach(async () => {
  await resetTestDb();
  const [row] = await db
    .insert(schema.locations)
    .values(makeLocation("base-tl"))
    .returning();
  locationId = row.id;
});

describe("getDueLocations", () => {
  it("returns never-fetched and overdue active locations, but not future or inactive ones", async () => {
    const now = Date.now();
    await db.delete(schema.locations);

    await db.insert(schema.locations).values(makeLocation("never-tl", { nextFetchAt: null }));
    await db.insert(schema.locations).values(
      makeLocation("overdue-tl", { nextFetchAt: new Date(now - 60_000).toISOString() })
    );
    await db.insert(schema.locations).values(
      makeLocation("future-tl", { nextFetchAt: new Date(now + 60_000).toISOString() })
    );
    await db.insert(schema.locations).values(
      makeLocation("inactive-tl", { isActive: false, nextFetchAt: null })
    );

    const due = (await queries.getDueLocations()).map((row) => row.locationKey).sort();

    expect(due).toEqual(["never-tl", "overdue-tl"]);
  });
});

describe("refresh run locking", () => {
  it("allows only one open run per location and releases it on completion", async () => {
    const first = await queries.acquireRefreshRun(locationId);
    expect(first).not.toBeNull();

    expect(await queries.acquireRefreshRun(locationId)).toBeNull();

    await queries.completeRefreshRun(first!.id, {
      completedAt: new Date().toISOString(),
      providersAttempted: 1,
      providersSucceeded: 1,
      status: "completed",
    });

    expect(await queries.acquireRefreshRun(locationId)).not.toBeNull();
  });

  it("reaps a stale open run so a crashed process cannot block forever", async () => {
    const staleStartedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    await db.insert(schema.refreshRuns).values({ locationId, startedAt: staleStartedAt });

    const acquired = await queries.acquireRefreshRun(locationId);

    expect(acquired).not.toBeNull();
    const rows = await db.select().from(schema.refreshRuns);
    const stale = rows.find((row) => row.startedAt === staleStartedAt);
    expect(stale?.completedAt).not.toBeNull();
    expect(stale?.status).toBe("failed");
  });
});

describe("upsertWeatherCache", () => {
  it("keeps a single row per location and replaces the payload", async () => {
    const base = {
      locationId,
      normalizedData: "{\"version\":1}",
      schemaVersion: 1,
      fetchedAt: "2026-08-23T00:00:00.000Z",
      expiresAt: "2026-08-23T06:00:00.000Z",
      createdAt: "2026-08-23T00:00:00.000Z",
      updatedAt: "2026-08-23T00:00:00.000Z",
    };

    await queries.upsertWeatherCache(base);
    await queries.upsertWeatherCache({
      ...base,
      normalizedData: "{\"version\":2}",
      schemaVersion: 2,
      fetchedAt: "2026-08-23T06:00:00.000Z",
      expiresAt: "2026-08-23T12:00:00.000Z",
      updatedAt: "2026-08-23T06:00:00.000Z",
    });

    const rows = await db.select().from(schema.weatherCache);
    expect(rows).toHaveLength(1);
    expect(rows[0].schemaVersion).toBe(2);
    expect(rows[0].normalizedData).toContain("\"version\":2");
  });
});

describe("closeStaleRefreshRuns", () => {
  it("closes open runs older than the threshold but leaves recent ones open", async () => {
    const now = Date.now();
    const [stale] = await db
      .insert(schema.refreshRuns)
      .values({ locationId, startedAt: new Date(now - 60 * 60 * 1000).toISOString() })
      .returning();
    const [recent] = await db
      .insert(schema.refreshRuns)
      .values({ locationId: null, startedAt: new Date(now - 60 * 1000).toISOString() })
      .returning();

    const closed = await queries.closeStaleRefreshRuns(
      new Date(now - 30 * 60 * 1000).toISOString()
    );

    expect(closed).toBe(1);
    const rows = await db.select().from(schema.refreshRuns);
    const staleAfter = rows.find((row) => row.id === stale.id)!;
    const recentAfter = rows.find((row) => row.id === recent.id)!;
    expect(staleAfter.completedAt).not.toBeNull();
    expect(recentAfter.completedAt).toBeNull();
  });
});

describe("getHealthSnapshot", () => {
  it("reports location counts, migration count, and the latest run", async () => {
    await db.insert(schema.refreshRuns).values({
      locationId,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      status: "completed",
    });

    const snapshot = await queries.getHealthSnapshot();
    const summary = await queries.getRefreshRunSummary(
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    );

    expect(snapshot.locations).toBe(1);
    expect(snapshot.activeLocations).toBe(1);
    expect(snapshot.migrations).toBeGreaterThanOrEqual(1);
    expect(snapshot.lastRun?.status).toBe("completed");
    expect(summary.total).toBe(1);
    expect(summary.completed).toBe(1);
    expect(summary.avgDurationMs).not.toBeNull();
  });
});
