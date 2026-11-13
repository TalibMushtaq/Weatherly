import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

type Db = typeof import("@/lib/db/client")["db"];
type Schema = typeof import("@/lib/db/schema");
type Worker = typeof import("@/workers/cleanup");

let db: Db;
let schema: Schema;
let worker: Worker;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", ":memory:");
  vi.stubEnv("LOCATION_ACTIVE_WINDOW_HOURS", "1");
  vi.stubEnv("PROVIDER_SNAPSHOT_RETENTION_DAYS", "1");
  vi.stubEnv("REFRESH_LOCK_STALE_MINUTES", "15");
  vi.resetModules();

  const client = await import("@/lib/db/client");
  schema = await import("@/lib/db/schema");
  migrate(client.db, { migrationsFolder: "drizzle" });
  db = client.db;

  worker = await import("@/workers/cleanup");
});

beforeEach(() => {
  db.delete(schema.refreshRuns).run();
  db.delete(schema.providerSnapshots).run();
  db.delete(schema.weatherCache).run();
  db.delete(schema.locations).run();
});

describe("runCleanupWorker", () => {
  it("deactivates stale locations, prunes old data, and closes stale runs", async () => {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    const location = db.insert(schema.locations)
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
      .returning()
      .get();

    db.insert(schema.providerSnapshots)
      .values({
        locationId: location.id,
        provider: "open-meteo",
        success: true,
        fetchedAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .run();

    db.insert(schema.refreshRuns)
      .values({
        locationId: location.id,
        startedAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
        completedAt: new Date(now - 2 * 24 * 60 * 60 * 1000 + 1000).toISOString(),
        status: "completed",
      })
      .run();

    const staleRun = db.insert(schema.refreshRuns)
      .values({ locationId: null, startedAt: new Date(now - 60 * 60 * 1000).toISOString() })
      .returning()
      .get();

    await worker.runCleanupWorker();

    const locationAfter = db.select().from(schema.locations).all().find((row) => row.id === location.id)!;
    const staleRunAfter = db.select().from(schema.refreshRuns).all().find((row) => row.id === staleRun.id)!;

    expect(locationAfter.isActive).toBe(false);
    expect(db.select().from(schema.providerSnapshots).all()).toHaveLength(0);
    expect(staleRunAfter.completedAt).not.toBeNull();
    expect(staleRunAfter.status).toBe("failed");
  });
});
