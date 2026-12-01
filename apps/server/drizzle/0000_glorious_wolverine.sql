CREATE TABLE `fetch_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`started_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`finished_at` text,
	`source_stats` text NOT NULL,
	`new_jobs` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`external_id` text NOT NULL,
	`url` text NOT NULL,
	`title` text NOT NULL,
	`company` text NOT NULL,
	`location` text NOT NULL,
	`work_mode` text NOT NULL,
	`salary_min` integer,
	`salary_max` integer,
	`description` text NOT NULL,
	`posted_at` text,
	`first_seen_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`fingerprint` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `jobs_source_external_idx` ON `jobs` (`source`,`external_id`);--> statement-breakpoint
CREATE INDEX `jobs_fingerprint_idx` ON `jobs` (`fingerprint`);--> statement-breakpoint
CREATE TABLE `matches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`job_id` integer NOT NULL,
	`role_search_id` integer NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`score` integer NOT NULL,
	`matched_terms` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`status_changed_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`role_search_id`) REFERENCES `role_searches`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `matches_job_role_idx` ON `matches` (`job_id`,`role_search_id`);--> statement-breakpoint
CREATE INDEX `matches_role_status_idx` ON `matches` (`role_search_id`,`status`);--> statement-breakpoint
CREATE TABLE `role_searches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`keywords` text NOT NULL,
	`bonus_skills` text NOT NULL,
	`exclude_keywords` text NOT NULL,
	`locations` text NOT NULL,
	`radius_miles` integer DEFAULT 20 NOT NULL,
	`remote_mode` text DEFAULT 'remote_preferred' NOT NULL,
	`min_salary` integer,
	`sources` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
