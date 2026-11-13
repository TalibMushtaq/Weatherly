import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

type Db = typeof import("@/lib/db/client")["db"];
type Schema = typeof import("@/lib/db/schema");
type LocationsService = typeof import("@/lib/locations/service");

let db: Db;
let schema: Schema;
let service: LocationsService;

const TOKYO = {
  id: 1850147,
  name: "Tokyo",
  country: "Japan",
  countryCode: "JP",
  adminArea: "Tokyo",
  latitude: 35.6895,
  longitude: 139.6917,
  timezone: "Asia/Tokyo",
};

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", ":memory:");
  vi.resetModules();
  const client = await import("@/lib/db/client");
  schema = await import("@/lib/db/schema");
  migrate(client.db, { migrationsFolder: "drizzle" });
  db = client.db;
  service = await import("@/lib/locations/service");
});

beforeEach(() => {
  db.delete(schema.refreshRuns).run();
  db.delete(schema.providerSnapshots).run();
  db.delete(schema.weatherCache).run();
  db.delete(schema.locations).run();
});

describe("resolveAndCreateLocation", () => {
  it("creates a location that is immediately due for the worker", () => {
    const result = service.resolveAndCreateLocation(TOKYO);
    const row = db.select().from(schema.locations).get()!;

    expect(result.created).toBe(true);
    expect(result.locationKey).toBe("tokyo-jp");
    expect(row.nextFetchAt).not.toBeNull();
    expect(row.adminArea).toBe("Tokyo");
    expect(row.isActive).toBe(true);
  });

  it("updates an existing row and counts the re-add as a request", () => {
    service.resolveAndCreateLocation(TOKYO);
    const result = service.resolveAndCreateLocation({ ...TOKYO, adminArea: "Kanto" });

    const rows = db.select().from(schema.locations).all();
    expect(result.created).toBe(false);
    expect(rows).toHaveLength(1);
    expect(rows[0].requestCount).toBe(2);
    expect(rows[0].adminArea).toBe("Kanto");
  });

  it("keys non-Latin names with the geocoding id", () => {
    const result = service.resolveAndCreateLocation({
      ...TOKYO,
      id: 42,
      name: "東京",
    });

    expect(result.locationKey).toBe("loc-42-jp");
  });

  it("disambiguates same-name cities in the same country by distance", () => {
    const first = service.resolveAndCreateLocation(TOKYO);
    const second = service.resolveAndCreateLocation({
      ...TOKYO,
      id: 999,
      name: "Springfield",
      country: "United States",
      countryCode: "US",
      latitude: 39.8,
      longitude: -89.6,
      timezone: "America/Chicago",
    });
    const third = service.resolveAndCreateLocation({
      ...TOKYO,
      id: 1000,
      name: "Springfield",
      country: "United States",
      countryCode: "US",
      latitude: 42.1,
      longitude: -72.5,
      timezone: "America/New_York",
    });

    expect(first.locationKey).toBe("tokyo-jp");
    expect(second.locationKey).toBe("springfield-us");
    expect(third.locationKey).toBe("springfield-us-1000");
    expect(db.select().from(schema.locations).all()).toHaveLength(3);
  });
});

describe("activateLocation", () => {
  it("initializes nextFetchAt on legacy rows that predate the change", () => {
    const now = new Date().toISOString();
    db.insert(schema.locations)
      .values({
        locationKey: "legacy-tl",
        name: "Legacy",
        country: "Testland",
        countryCode: "TL",
        latitude: 1,
        longitude: 1,
        timezone: "UTC",
        isActive: false,
        nextFetchAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    expect(service.activateLocation("legacy-tl")).not.toBeNull();
    const row = db.select().from(schema.locations).get()!;
    expect(row.isActive).toBe(true);
    expect(row.nextFetchAt).not.toBeNull();
  });
});
