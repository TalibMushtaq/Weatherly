CREATE INDEX `location_requested_idx` ON `locations` (`last_requested_at`);--> statement-breakpoint
CREATE INDEX `snapshot_location_fetched_idx` ON `provider_snapshots` (`location_id`,`fetched_at`);--> statement-breakpoint
CREATE INDEX `snapshot_fetched_idx` ON `provider_snapshots` (`fetched_at`);--> statement-breakpoint
CREATE INDEX `refresh_started_idx` ON `refresh_runs` (`started_at`);--> statement-breakpoint
CREATE INDEX `refresh_completed_idx` ON `refresh_runs` (`completed_at`);--> statement-breakpoint
-- Existing installs may already have several open runs for one location; close
-- all but the newest before the partial unique index can be created.
UPDATE `refresh_runs` SET `completed_at` = `started_at`, `status` = 'failed', `error` = 'duplicate open run closed during migration' WHERE `completed_at` IS NULL AND `location_id` IS NOT NULL AND `id` NOT IN (SELECT MAX(`id`) FROM `refresh_runs` WHERE `completed_at` IS NULL AND `location_id` IS NOT NULL GROUP BY `location_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_open_run_per_location` ON `refresh_runs` (`location_id`) WHERE "refresh_runs"."completed_at" IS NULL AND "refresh_runs"."location_id" IS NOT NULL;--> statement-breakpoint
-- The cache switches from append-only rows to one row per location; keep the
-- newest payload per location before enforcing uniqueness.
DELETE FROM `weather_cache` WHERE `id` NOT IN (SELECT MAX(`id`) FROM `weather_cache` GROUP BY `location_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `weather_cache_location_idx` ON `weather_cache` (`location_id`);