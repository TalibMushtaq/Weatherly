import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { testDb as db, ensureTestDb, resetTestDb } from "@/tests/helpers/test-db";
import * as schema from "@/lib/db/schema";

vi.mock("@/lib/db/client", async () => {
  const helper = await import("@/tests/helpers/test-db");
  return { db: helper.testDb, pool: helper.testPool };
});

let worker: typeof import("@/workers/cleanup");

beforeAll(async () => {
  vi.stubEnv("LOCATION_ACTIVE_WINDOW_HOURS", "1");
  vi.stubEnv("PROVIDER_SNAPSHOT_RETENTION_DAYS", "1");
  vi.stubEnv("REFRESH_LOCK_STALE_MINUTES", "15");
  await ensureTestDb();
  worker = await import("@/workers/cleanup");
});

beforeEach(async () => {
  await resetTestDb();
});

describe("runCleanupWorker", () => {
  it("deactivates stale locations, prunes old data, and closes stale runs", async () => {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    const [location] = await db
      .insert(schema.locations)
      .values({
        locationKey: "stale-tl",
        name: "Stale",
        country: "Testland",
        countryCode: "TL",
        latitude: 1,
        longitude: 1,
        timezone: "UTC",
        isActive: true,
        lastRequestedAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning();

    await db.insert(schema.providerSnapshots).values({
      locationId: location.id,
      provider: "open-meteo",
      success: true,
      fetchedAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
    });

    await db.insert(schema.refreshRuns).values({
      locationId: location.id,
      startedAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
      completedAt: new Date(now - 2 * 24 * 60 * 60 * 1000 + 1000).toISOString(),
      status: "completed",
    });

    const [staleRun] = await db
      .insert(schema.refreshRuns)
      .values({ locationId: null, startedAt: new Date(now - 60 * 60 * 1000).toISOString() })
      .returning();

    await worker.runCleanupWorker();

    const locationsAfter = await db.select().from(schema.locations);
    const runsAfter = await db.select().from(schema.refreshRuns);
    const locationAfter = locationsAfter.find((row) => row.id === location.id)!;
    const staleRunAfter = runsAfter.find((row) => row.id === staleRun.id)!;

    expect(locationAfter.isActive).toBe(false);
    expect(await db.select().from(schema.providerSnapshots)).toHaveLength(0);
    expect(staleRunAfter.completedAt).not.toBeNull();
    expect(staleRunAfter.status).toBe("failed");
  });
});
