CREATE TABLE "locations" (
	"id" serial PRIMARY KEY,
	"location_key" text NOT NULL,
	"name" text NOT NULL,
	"country" text,
	"country_code" text,
	"admin_area" text,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"timezone" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"last_requested_at" text,
	"last_fetched_at" text,
	"next_fetch_at" text,
	"request_count" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_snapshots" (
	"id" serial PRIMARY KEY,
	"location_id" integer NOT NULL,
	"provider" text NOT NULL,
	"success" boolean NOT NULL,
	"error_message" text,
	"latency_ms" integer,
	"raw_data" text,
	"fetched_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_runs" (
	"id" serial PRIMARY KEY,
	"location_id" integer,
	"started_at" text NOT NULL,
	"completed_at" text,
	"providers_attempted" integer,
	"providers_succeeded" integer,
	"status" text,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "weather_cache" (
	"id" serial PRIMARY KEY,
	"location_id" integer NOT NULL,
	"normalized_data" text NOT NULL,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"fetched_at" text NOT NULL,
	"expires_at" text NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "location_key_idx" ON "locations" ("location_key");--> statement-breakpoint
CREATE INDEX "active_fetch_idx" ON "locations" ("is_active","next_fetch_at");--> statement-breakpoint
CREATE INDEX "location_requested_idx" ON "locations" ("last_requested_at");--> statement-breakpoint
CREATE INDEX "snapshot_location_fetched_idx" ON "provider_snapshots" ("location_id","fetched_at");--> statement-breakpoint
CREATE INDEX "snapshot_fetched_idx" ON "provider_snapshots" ("fetched_at");--> statement-breakpoint
CREATE INDEX "refresh_started_idx" ON "refresh_runs" ("started_at");--> statement-breakpoint
CREATE INDEX "refresh_completed_idx" ON "refresh_runs" ("completed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "one_open_run_per_location" ON "refresh_runs" ("location_id") WHERE "completed_at" IS NULL AND "location_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "weather_cache_location_idx" ON "weather_cache" ("location_id");--> statement-breakpoint
ALTER TABLE "provider_snapshots" ADD CONSTRAINT "provider_snapshots_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "refresh_runs" ADD CONSTRAINT "refresh_runs_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "weather_cache" ADD CONSTRAINT "weather_cache_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE CASCADE;