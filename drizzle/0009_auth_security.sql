CREATE TABLE `password_reset_tokens` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_email_id` TEXT NOT NULL REFERENCES `account_emails`(`id`),
  `token_hash` TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `used_at` TEXT,
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_tokens_token_hash_unique`
  ON `password_reset_tokens` (`token_hash`);
--> statement-breakpoint
CREATE INDEX `password_reset_tokens_account_email_id_index`
  ON `password_reset_tokens` (`account_email_id`);
--> statement-breakpoint
CREATE TABLE `known_login_devices` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `device_hash` TEXT NOT NULL,
  `device_label` TEXT NOT NULL,
  `user_agent` TEXT,
  `last_ip_hash` TEXT,
  `first_seen_at` TEXT NOT NULL,
  `last_seen_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX `known_login_devices_account_id_index`
  ON `known_login_devices` (`account_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `known_login_devices_account_device_unique`
  ON `known_login_devices` (`account_id`, `device_hash`);
