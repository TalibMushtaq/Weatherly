PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_refresh_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`location_id` integer,
	`started_at` text NOT NULL,
	`completed_at` text,
	`providers_attempted` integer,
	`providers_succeeded` integer,
	`status` text,
	`error` text,
	CONSTRAINT `refresh_runs_location_id_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`)
);
--> statement-breakpoint
INSERT INTO `__new_refresh_runs`(`id`, `location_id`, `started_at`, `completed_at`, `providers_attempted`, `providers_succeeded`, `status`, `error`) SELECT `id`, `location_id`, `started_at`, `completed_at`, `providers_attempted`, `providers_succeeded`, `status`, `error` FROM `refresh_runs`;--> statement-breakpoint
DROP TABLE `refresh_runs`;--> statement-breakpoint
ALTER TABLE `__new_refresh_runs` RENAME TO `refresh_runs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;