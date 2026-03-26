CREATE TABLE `run_input_chunks` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`chunk_index` integer NOT NULL,
	`from_tick` integer NOT NULL,
	`to_tick` integer NOT NULL,
	`input_count` integer NOT NULL,
	`payload_json` text NOT NULL,
	`payload_hash` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_email_verification_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`email` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_email_verification_tokens`("id", "player_id", "email", "token", "expires_at", "used_at") SELECT "id", "player_id", "email", "token", "expires_at", "used_at" FROM `email_verification_tokens`;--> statement-breakpoint
DROP TABLE `email_verification_tokens`;--> statement-breakpoint
ALTER TABLE `__new_email_verification_tokens` RENAME TO `email_verification_tokens`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_players` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`course` text NOT NULL,
	`email` text,
	`email_verified` integer DEFAULT false NOT NULL,
	`email_verified_at` text,
	`best_score` integer DEFAULT 0 NOT NULL,
	`play_count` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_players`("id", "name", "course", "email", "email_verified", "email_verified_at", "best_score", "play_count", "created_at", "updated_at") SELECT "id", "name", "course", "email", "email_verified", "email_verified_at", "best_score", "play_count", "created_at", "updated_at" FROM `players`;--> statement-breakpoint
DROP TABLE `players`;--> statement-breakpoint
ALTER TABLE `__new_players` RENAME TO `players`;--> statement-breakpoint
CREATE TABLE `__new_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text,
	`status` text DEFAULT 'started' NOT NULL,
	`seed` text NOT NULL,
	`engine_version` text NOT NULL,
	`tick_rate` integer DEFAULT 60 NOT NULL,
	`config_json` text NOT NULL,
	`submit_token_hash` text NOT NULL,
	`started_at` text NOT NULL,
	`submitted_at` text,
	`finished_at` text,
	`final_tick` integer,
	`official_score` integer,
	`official_duration_ticks` integer,
	`end_reason` text,
	`client_score` integer,
	`client_duration_ms` integer,
	`suspicion_flags` text,
	`validation_error` text,
	`input_mode` text DEFAULT 'full_submit' NOT NULL,
	`input_count` integer DEFAULT 0 NOT NULL,
	`created_ip_hash` text,
	`user_agent` text,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_runs`("id", "player_id", "status", "seed", "engine_version", "tick_rate", "config_json", "submit_token_hash", "started_at", "submitted_at", "finished_at", "final_tick", "official_score", "official_duration_ticks", "end_reason", "client_score", "client_duration_ms", "suspicion_flags", "validation_error", "input_mode", "input_count", "created_ip_hash", "user_agent") SELECT "id", "player_id", "status", "seed", "engine_version", "tick_rate", "config_json", "submit_token_hash", "started_at", "submitted_at", "finished_at", "final_tick", "official_score", "official_duration_ticks", "end_reason", "client_score", "client_duration_ms", "suspicion_flags", "validation_error", "input_mode", "input_count", "created_ip_hash", "user_agent" FROM `runs`;--> statement-breakpoint
DROP TABLE `runs`;--> statement-breakpoint
ALTER TABLE `__new_runs` RENAME TO `runs`;