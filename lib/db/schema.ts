import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const locations = sqliteTable(
  "locations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    locationKey: text("location_key").notNull(),
    name: text("name").notNull(),
    country: text("country"),
    countryCode: text("country_code"),
    adminArea: text("admin_area"),
    latitude: real("latitude").notNull(),
    longitude: real("longitude").notNull(),
    timezone: text("timezone").notNull(),

    isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),

    lastRequestedAt: text("last_requested_at"),
    lastFetchedAt: text("last_fetched_at"),
    nextFetchAt: text("next_fetch_at"),

    requestCount: integer("request_count").notNull().default(0),

    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("location_key_idx").on(t.locationKey),
    index("active_fetch_idx").on(t.isActive, t.nextFetchAt),
    // listLocations orders by recency; without this index every page load scans
    index("location_requested_idx").on(t.lastRequestedAt),
  ]
);

export const weatherCache = sqliteTable(
  "weather_cache",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id),
    normalizedData: text("normalized_data").notNull(),
    schemaVersion: integer("schema_version").notNull().default(1),
    fetchedAt: text("fetched_at").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    // One cache row per location: the collector upserts it, and provider_snapshots
    // already preserves the refresh history we need for diagnostics.
    uniqueIndex("weather_cache_location_idx").on(t.locationId),
  ]
);

export const providerSnapshots = sqliteTable(
  "provider_snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id),
    provider: text("provider").notNull(),
    success: integer("success", { mode: "boolean" }).notNull(),
    errorMessage: text("error_message"),
    latencyMs: integer("latency_ms"),
    rawData: text("raw_data"),
    fetchedAt: text("fetched_at").notNull(),
  },
  (t) => [
    // The sources endpoint filters by location + recent fetch window
    index("snapshot_location_fetched_idx").on(t.locationId, t.fetchedAt),
    // Cleanup deletes purely by age
    index("snapshot_fetched_idx").on(t.fetchedAt),
  ]
);

export const refreshRuns = sqliteTable(
  "refresh_runs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    // Nullable so worker-level "global" overlap-guard runs can be recorded without a location
    locationId: integer("location_id").references(() => locations.id),
    startedAt: text("started_at").notNull(),
    completedAt: text("completed_at"),
    providersAttempted: integer("providers_attempted"),
    providersSucceeded: integer("providers_succeeded"),
    status: text("status"),
    error: text("error"),
  },
  (t) => [
    index("refresh_started_idx").on(t.startedAt),
    index("refresh_completed_idx").on(t.completedAt),
    // Enforces one in-flight run per location across processes (web + worker).
    // The worker's global guard row has location_id NULL and is excluded.
    uniqueIndex("one_open_run_per_location")
      .on(t.locationId)
      .where(sql`${t.completedAt} IS NULL AND ${t.locationId} IS NOT NULL`),
  ]
);
