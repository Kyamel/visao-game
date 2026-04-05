PRAGMA foreign_keys=OFF;

DROP TABLE IF EXISTS `account_follows`;
DROP TABLE IF EXISTS `run_input_chunks`;
DROP TABLE IF EXISTS `runs`;
DROP TABLE IF EXISTS `email_verification_tokens`;
DROP TABLE IF EXISTS `auth_sessions`;
DROP TABLE IF EXISTS `account_emails`;
DROP TABLE IF EXISTS `account_credentials`;
DROP TABLE IF EXISTS `accounts`;
DROP TABLE IF EXISTS `follows`;
DROP TABLE IF EXISTS `players`;

CREATE TABLE `accounts` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `username` TEXT NOT NULL,
  `username_lower` TEXT NOT NULL,
  `course` TEXT NOT NULL,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
CREATE UNIQUE INDEX `accounts_username_lower_unique`
  ON `accounts` (`username_lower`);

CREATE TABLE `account_credentials` (
  `account_id` TEXT PRIMARY KEY NOT NULL REFERENCES `accounts`(`id`),
  `password_hash` TEXT NOT NULL,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);

CREATE TABLE `account_emails` (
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
CREATE UNIQUE INDEX `account_emails_email_normalized_unique`
  ON `account_emails` (`email_normalized`);
CREATE INDEX `account_emails_account_id_index`
  ON `account_emails` (`account_id`);

CREATE TABLE `auth_sessions` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `token_hash` TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `ip_hash` TEXT,
  `user_agent` TEXT,
  `created_at` TEXT NOT NULL,
  `last_seen_at` TEXT NOT NULL
);
CREATE UNIQUE INDEX `auth_sessions_token_hash_unique`
  ON `auth_sessions` (`token_hash`);
CREATE INDEX `auth_sessions_account_id_index`
  ON `auth_sessions` (`account_id`);

CREATE TABLE `email_verification_tokens` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `account_email_id` TEXT NOT NULL REFERENCES `account_emails`(`id`),
  `token_hash` TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `used_at` TEXT,
  `created_at` TEXT NOT NULL
);
CREATE UNIQUE INDEX `email_verification_tokens_token_hash_unique`
  ON `email_verification_tokens` (`token_hash`);
CREATE INDEX `email_verification_tokens_account_email_id_index`
  ON `email_verification_tokens` (`account_email_id`);

CREATE TABLE `runs` (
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
  `state_snapshots_json` TEXT,
  `client_score` INTEGER,
  `client_duration_ms` INTEGER,
  `suspicion_flags` TEXT,
  `validation_error` TEXT,
  `input_mode` TEXT NOT NULL DEFAULT 'full_submit',
  `input_count` INTEGER NOT NULL DEFAULT 0,
  `created_ip_hash` TEXT,
  `user_agent` TEXT
);
CREATE INDEX `runs_account_id_index`
  ON `runs` (`account_id`);
CREATE INDEX `runs_status_score_index`
  ON `runs` (`status`, `official_score`);
CREATE INDEX `runs_leaderboard_version_index`
  ON `runs` (`leaderboard_version`);
CREATE INDEX `runs_identity_kind_index`
  ON `runs` (`identity_kind`);

CREATE TABLE `run_input_chunks` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `run_id` TEXT NOT NULL REFERENCES `runs`(`id`),
  `chunk_index` INTEGER NOT NULL,
  `from_tick` INTEGER NOT NULL,
  `to_tick` INTEGER NOT NULL,
  `input_count` INTEGER NOT NULL,
  `payload_json` TEXT NOT NULL,
  `payload_hash` TEXT,
  `created_at` TEXT NOT NULL
);
CREATE UNIQUE INDEX `run_input_chunks_run_id_chunk_index_unique`
  ON `run_input_chunks` (`run_id`, `chunk_index`);

CREATE TABLE `account_follows` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `follower_account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `followed_account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `created_at` TEXT NOT NULL
);
CREATE UNIQUE INDEX `account_follows_pair_unique`
  ON `account_follows` (`follower_account_id`, `followed_account_id`);

PRAGMA foreign_keys=ON;
