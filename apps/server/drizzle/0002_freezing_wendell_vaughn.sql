CREATE TABLE `watched_companies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ats` text NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `watched_companies_ats_slug_idx` ON `watched_companies` (`ats`,`slug`);