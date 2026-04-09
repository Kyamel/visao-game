CREATE TABLE IF NOT EXISTS `accounts` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `username` TEXT NOT NULL,
  `username_lower` TEXT NOT NULL,
  `course` TEXT NOT NULL,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `accounts_username_lower_unique`
  ON `accounts` (`username_lower`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `account_credentials` (
  `account_id` TEXT PRIMARY KEY NOT NULL REFERENCES `accounts`(`id`),
  `password_hash` TEXT NOT NULL,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `account_emails` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `email` TEXT NOT NULL,
  `email_normalized` TEXT NOT NULL,
  `is_primary` INTEGER NOT NULL DEFAULT 1,
  `is_verified` INTEGER NOT NULL DEFAULT 0,
  `verified_at` TEXT,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `account_emails_email_normalized_unique`
  ON `account_emails` (`email_normalized`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `account_emails_account_id_index`
  ON `account_emails` (`account_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_sessions` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `token_hash` TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `ip_hash` TEXT,
  `user_agent` TEXT,
  `created_at` TEXT NOT NULL,
  `last_seen_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `auth_sessions_token_hash_unique`
  ON `auth_sessions` (`token_hash`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `auth_sessions_account_id_index`
  ON `auth_sessions` (`account_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `email_verification_tokens` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_email_id` TEXT NOT NULL REFERENCES `account_emails`(`id`),
  `token_hash` TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `used_at` TEXT,
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `email_verification_tokens_token_hash_unique`
  ON `email_verification_tokens` (`token_hash`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `email_verification_tokens_account_email_id_index`
  ON `email_verification_tokens` (`account_email_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_email_id` TEXT NOT NULL REFERENCES `account_emails`(`id`),
  `token_hash` TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `used_at` TEXT,
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `password_reset_tokens_token_hash_unique`
  ON `password_reset_tokens` (`token_hash`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `password_reset_tokens_account_email_id_index`
  ON `password_reset_tokens` (`account_email_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `known_login_devices` (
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
CREATE INDEX IF NOT EXISTS `known_login_devices_account_id_index`
  ON `known_login_devices` (`account_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `known_login_devices_account_device_unique`
  ON `known_login_devices` (`account_id`, `device_hash`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `runs` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_id` TEXT REFERENCES `accounts`(`id`),
  `status` TEXT NOT NULL DEFAULT 'started',
  `identity_kind` TEXT NOT NULL DEFAULT 'anonymous',
  `leaderboard_name` TEXT,
  `leaderboard_course` TEXT,
  `leaderboard_version` TEXT NOT NULL,
  `seed` TEXT NOT NULL,
  `engine_version` TEXT NOT NULL,
  `tick_rate` INTEGER NOT NULL DEFAULT 60,
  `config_json` TEXT NOT NULL,
  `submit_token_hash` TEXT NOT NULL,
  `started_at` TEXT NOT NULL,
  `submitted_at` TEXT,
  `finished_at` TEXT,
  `final_tick` INTEGER,
  `official_score` INTEGER,
  `official_duration_ticks` INTEGER,
  `end_reason` TEXT,
  `final_state_hash` TEXT,
  `client_score` INTEGER,
  `client_duration_ms` INTEGER,
  `suspicion_flags` TEXT,
  `validation_error` TEXT,
  `input_count` INTEGER NOT NULL DEFAULT 0,
  `created_ip_hash` TEXT,
  `user_agent` TEXT,
  `kill_stats_json` TEXT
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_account_id_index`
  ON `runs` (`account_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_account_status_finished_index`
  ON `runs` (`account_id`, `status`, `finished_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_status_score_index`
  ON `runs` (`status`, `official_score`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_leaderboard_version_index`
  ON `runs` (`leaderboard_version`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_identity_kind_index`
  ON `runs` (`identity_kind`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_created_ip_started_at_index`
  ON `runs` (`created_ip_hash`, `started_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `runs_created_ip_submitted_at_index`
  ON `runs` (`created_ip_hash`, `submitted_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `run_input_chunks` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `run_id` TEXT NOT NULL REFERENCES `runs`(`id`),
  `chunk_index` INTEGER NOT NULL,
  `from_tick` INTEGER NOT NULL,
  `to_tick` INTEGER NOT NULL,
  `input_count` INTEGER NOT NULL,
  `payload_json` TEXT NOT NULL,
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `run_input_chunks_run_id_chunk_index_unique`
  ON `run_input_chunks` (`run_id`, `chunk_index`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `account_follows` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `follower_account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `followed_account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `account_follows_followed_account_id_index`
  ON `account_follows` (`followed_account_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `account_follows_pair_unique`
  ON `account_follows` (`follower_account_id`, `followed_account_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `account_kill_stats` (
  `account_id` TEXT PRIMARY KEY REFERENCES `accounts`(`id`),
  `fighter_kills` INTEGER NOT NULL DEFAULT 0,
  `asteroid_kills` INTEGER NOT NULL DEFAULT 0,
  `golden_asteroid_kills` INTEGER NOT NULL DEFAULT 0,
  `kamikaze_kills` INTEGER NOT NULL DEFAULT 0,
  `ghost_kills` INTEGER NOT NULL DEFAULT 0,
  `boss_kills` INTEGER NOT NULL DEFAULT 0,
  `destroyer_kills` INTEGER NOT NULL DEFAULT 0,
  `kamikaze_boss_kills` INTEGER NOT NULL DEFAULT 0,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `failed_login_attempts` (
  `id` TEXT PRIMARY KEY,
  `login_lower` TEXT NOT NULL,
  `attempted_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `failed_login_attempts_login_lower_index`
  ON `failed_login_attempts` (`login_lower`);
