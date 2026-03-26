-- Migration: 0001_architecture_refactor
-- Refatora o schema para cumprir com a arquitetura proposta:
-- - players: adiciona updated_at, muda timestamps de INTEGER para TEXT (ISO 8601)
-- - runs: reconstrói com suporte a engine determinística (seed, submit_token, status…)
-- - run_input_chunks: nova tabela para inputs em chunks
-- - email_verification_tokens: muda timestamps de INTEGER para TEXT

PRAGMA foreign_keys=OFF;
--> statement-breakpoint

-- =============================================================================
-- 1. players — adiciona updated_at e migra timestamps INTEGER → TEXT
-- =============================================================================

-- Recria players com novos tipos e updated_at
CREATE TABLE `players_new` (
  `id`                TEXT PRIMARY KEY NOT NULL,
  `name`              TEXT NOT NULL,
  `course`            TEXT NOT NULL,
  `email`             TEXT,
  `email_verified`    INTEGER NOT NULL DEFAULT false,
  `email_verified_at` TEXT,
  `best_score`        INTEGER NOT NULL DEFAULT 0,
  `play_count`        INTEGER NOT NULL DEFAULT 0,
  `created_at`        TEXT NOT NULL,
  `updated_at`        TEXT NOT NULL
);
--> statement-breakpoint

INSERT INTO `players_new`
  (`id`, `name`, `course`, `email`, `email_verified`, `email_verified_at`,
   `best_score`, `play_count`, `created_at`, `updated_at`)
SELECT
  `id`, `name`, `course`, `email`, `email_verified`,
  CASE WHEN `email_verified_at` IS NOT NULL
       THEN datetime(`email_verified_at`, 'unixepoch')
       ELSE NULL END,
  `best_score`, `play_count`,
  datetime(`created_at`, 'unixepoch'),
  datetime(`created_at`, 'unixepoch')
FROM `players`;
--> statement-breakpoint

DROP TABLE `players`;
--> statement-breakpoint
ALTER TABLE `players_new` RENAME TO `players`;
--> statement-breakpoint

CREATE UNIQUE INDEX `idx_players_email`
  ON `players`(`email`) WHERE `email` IS NOT NULL;
--> statement-breakpoint

-- =============================================================================
-- 2. email_verification_tokens — migra timestamps INTEGER → TEXT
-- =============================================================================

CREATE TABLE `email_verification_tokens_new` (
  `id`         TEXT PRIMARY KEY NOT NULL,
  `player_id`  TEXT NOT NULL,
  `email`      TEXT NOT NULL,
  `token`      TEXT NOT NULL,
  `expires_at` TEXT NOT NULL,
  `used_at`    TEXT,
  FOREIGN KEY (`player_id`) REFERENCES `players`(`id`)
);
--> statement-breakpoint

INSERT INTO `email_verification_tokens_new`
  (`id`, `player_id`, `email`, `token`, `expires_at`, `used_at`)
SELECT
  `id`, `player_id`, `email`, `token`,
  datetime(`expires_at`, 'unixepoch'),
  CASE WHEN `used_at` IS NOT NULL THEN datetime(`used_at`, 'unixepoch') ELSE NULL END
FROM `email_verification_tokens`;
--> statement-breakpoint

DROP TABLE `email_verification_tokens`;
--> statement-breakpoint
ALTER TABLE `email_verification_tokens_new` RENAME TO `email_verification_tokens`;
--> statement-breakpoint

-- =============================================================================
-- 3. runs — descarta o schema antigo e cria o novo
--    (score e duration_seconds não têm equivalente direto; dados antigos perdem-se)
-- =============================================================================

DROP TABLE `runs`;
--> statement-breakpoint

CREATE TABLE `runs` (
  `id`                      TEXT PRIMARY KEY NOT NULL,
  `player_id`               TEXT,
  `status`                  TEXT NOT NULL DEFAULT 'started',

  `seed`                    TEXT NOT NULL,
  `engine_version`          TEXT NOT NULL,
  `tick_rate`               INTEGER NOT NULL DEFAULT 60,
  `config_json`             TEXT NOT NULL,
  `submit_token_hash`       TEXT NOT NULL,

  `started_at`              TEXT NOT NULL,
  `submitted_at`            TEXT,
  `finished_at`             TEXT,

  `final_tick`              INTEGER,
  `official_score`          INTEGER,
  `official_duration_ticks` INTEGER,
  `end_reason`              TEXT,

  `client_score`            INTEGER,
  `client_duration_ms`      INTEGER,

  `suspicion_flags`         TEXT,
  `validation_error`        TEXT,

  `input_mode`              TEXT NOT NULL DEFAULT 'full_submit',
  `input_count`             INTEGER NOT NULL DEFAULT 0,

  `created_ip_hash`         TEXT,
  `user_agent`              TEXT,

  FOREIGN KEY (`player_id`) REFERENCES `players`(`id`)
);
--> statement-breakpoint

-- =============================================================================
-- 4. run_input_chunks — nova tabela
-- =============================================================================

CREATE TABLE `run_input_chunks` (
  `id`           TEXT PRIMARY KEY NOT NULL,
  `run_id`       TEXT NOT NULL,
  `chunk_index`  INTEGER NOT NULL,
  `from_tick`    INTEGER NOT NULL,
  `to_tick`      INTEGER NOT NULL,
  `input_count`  INTEGER NOT NULL,
  `payload_json` TEXT NOT NULL,
  `payload_hash` TEXT,
  `created_at`   TEXT NOT NULL,
  FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`)
);
--> statement-breakpoint

PRAGMA foreign_keys=ON;
