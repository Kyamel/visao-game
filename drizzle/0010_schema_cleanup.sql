DROP TABLE IF EXISTS `system_settings`;
--> statement-breakpoint

DROP TABLE IF EXISTS `run_input_chunks_new`;
--> statement-breakpoint

DROP TABLE IF EXISTS `account_follows_new`;
--> statement-breakpoint

DROP TABLE IF EXISTS `runs_new`;
--> statement-breakpoint

CREATE TABLE `runs_new` (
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
  `user_agent` TEXT
);
--> statement-breakpoint

CREATE TABLE `run_input_chunks_new` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `run_id` TEXT NOT NULL REFERENCES `runs_new`(`id`),
  `chunk_index` INTEGER NOT NULL,
  `from_tick` INTEGER NOT NULL,
  `to_tick` INTEGER NOT NULL,
  `input_count` INTEGER NOT NULL,
  `payload_json` TEXT NOT NULL,
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint

INSERT INTO `runs_new` (
  `id`,
  `account_id`,
  `status`,
  `identity_kind`,
  `leaderboard_name`,
  `leaderboard_course`,
  `leaderboard_version`,
  `seed`,
  `engine_version`,
  `tick_rate`,
  `config_json`,
  `submit_token_hash`,
  `started_at`,
  `submitted_at`,
  `finished_at`,
  `final_tick`,
  `official_score`,
  `official_duration_ticks`,
  `end_reason`,
  `final_state_hash`,
  `client_score`,
  `client_duration_ms`,
  `suspicion_flags`,
  `validation_error`,
  `input_count`,
  `created_ip_hash`,
  `user_agent`
)
SELECT
  `id`,
  `account_id`,
  `status`,
  `identity_kind`,
  `leaderboard_name`,
  `leaderboard_course`,
  `leaderboard_version`,
  `seed`,
  `engine_version`,
  `tick_rate`,
  `config_json`,
  `submit_token_hash`,
  `started_at`,
  `submitted_at`,
  `finished_at`,
  `final_tick`,
  `official_score`,
  `official_duration_ticks`,
  `end_reason`,
  `final_state_hash`,
  `client_score`,
  `client_duration_ms`,
  `suspicion_flags`,
  `validation_error`,
  `input_count`,
  `created_ip_hash`,
  `user_agent`
FROM `runs`;
--> statement-breakpoint

INSERT INTO `run_input_chunks_new` (
  `id`,
  `run_id`,
  `chunk_index`,
  `from_tick`,
  `to_tick`,
  `input_count`,
  `payload_json`,
  `created_at`
)
SELECT
  `id`,
  `run_id`,
  `chunk_index`,
  `from_tick`,
  `to_tick`,
  `input_count`,
  `payload_json`,
  `created_at`
FROM `run_input_chunks`;
--> statement-breakpoint

DROP TABLE `run_input_chunks`;
--> statement-breakpoint

DROP TABLE `runs`;
--> statement-breakpoint

ALTER TABLE `runs_new` RENAME TO `runs`;
--> statement-breakpoint

ALTER TABLE `run_input_chunks_new` RENAME TO `run_input_chunks`;
--> statement-breakpoint

CREATE INDEX `runs_account_id_index`
  ON `runs` (`account_id`);
--> statement-breakpoint
CREATE INDEX `runs_account_status_finished_index`
  ON `runs` (`account_id`, `status`, `finished_at`);
--> statement-breakpoint
CREATE INDEX `runs_status_score_index`
  ON `runs` (`status`, `official_score`);
--> statement-breakpoint
CREATE INDEX `runs_leaderboard_version_index`
  ON `runs` (`leaderboard_version`);
--> statement-breakpoint
CREATE INDEX `runs_identity_kind_index`
  ON `runs` (`identity_kind`);
--> statement-breakpoint
CREATE INDEX `runs_created_ip_started_at_index`
  ON `runs` (`created_ip_hash`, `started_at`);
--> statement-breakpoint
CREATE INDEX `runs_created_ip_submitted_at_index`
  ON `runs` (`created_ip_hash`, `submitted_at`);
--> statement-breakpoint

CREATE UNIQUE INDEX `run_input_chunks_run_id_chunk_index_unique`
  ON `run_input_chunks` (`run_id`, `chunk_index`);
--> statement-breakpoint

CREATE TABLE `account_follows_new` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `follower_account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `followed_account_id` TEXT NOT NULL REFERENCES `accounts`(`id`),
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint

INSERT INTO `account_follows_new` (
  `id`,
  `follower_account_id`,
  `followed_account_id`,
  `created_at`
)
SELECT
  `id`,
  `follower_account_id`,
  `followed_account_id`,
  `created_at`
FROM `account_follows`;
--> statement-breakpoint

DROP TABLE `account_follows`;
--> statement-breakpoint

ALTER TABLE `account_follows_new` RENAME TO `account_follows`;
--> statement-breakpoint

CREATE INDEX `account_follows_followed_account_id_index`
  ON `account_follows` (`followed_account_id`);
--> statement-breakpoint

CREATE UNIQUE INDEX `account_follows_pair_unique`
  ON `account_follows` (`follower_account_id`, `followed_account_id`);
