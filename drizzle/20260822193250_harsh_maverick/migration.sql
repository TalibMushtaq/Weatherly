CREATE TABLE `locations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`location_key` text NOT NULL,
	`name` text NOT NULL,
	`country` text,
	`country_code` text,
	`admin_area` text,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`timezone` text NOT NULL,
	`is_active` integer DEFAULT false NOT NULL,
	`last_requested_at` text,
	`last_fetched_at` text,
	`next_fetch_at` text,
	`request_count` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `location_key_idx` ON `locations` (`location_key`);--> statement-breakpoint
CREATE INDEX `active_fetch_idx` ON `locations` (`is_active`,`next_fetch_at`);--> statement-breakpoint
CREATE TABLE `provider_snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`location_id` integer NOT NULL,
	`provider` text NOT NULL,
	`success` integer NOT NULL,
	`error_message` text,
	`latency_ms` integer,
	`raw_data` text,
	`fetched_at` text NOT NULL,
	FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `refresh_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`location_id` integer NOT NULL,
	`started_at` text NOT NULL,
	`completed_at` text,
	`providers_attempted` integer,
	`providers_succeeded` integer,
	`status` text,
	`error` text,
	FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `weather_cache` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`location_id` integer NOT NULL,
	`normalized_data` text NOT NULL,
	`schema_version` integer DEFAULT 1 NOT NULL,
	`fetched_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON UPDATE no action ON DELETE no action
);
