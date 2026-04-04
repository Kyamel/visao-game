CREATE TABLE `system_settings` (
  `key` TEXT PRIMARY KEY NOT NULL,
  `value` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
INSERT INTO `system_settings` (`key`, `value`, `updated_at`)
VALUES ('active_engine_version', '1.0.0', datetime('now'));
