-- Migration 0011: kill stats para sistema de conquistas (engine v1.2.0)

ALTER TABLE runs ADD COLUMN kill_stats_json TEXT;

CREATE TABLE account_kill_stats (
  account_id          TEXT PRIMARY KEY REFERENCES accounts(id),
  fighter_kills       INTEGER NOT NULL DEFAULT 0,
  asteroid_kills      INTEGER NOT NULL DEFAULT 0,
  golden_asteroid_kills INTEGER NOT NULL DEFAULT 0,
  kamikaze_kills      INTEGER NOT NULL DEFAULT 0,
  ghost_kills         INTEGER NOT NULL DEFAULT 0,
  boss_kills          INTEGER NOT NULL DEFAULT 0,
  destroyer_kills     INTEGER NOT NULL DEFAULT 0,
  kamikaze_boss_kills INTEGER NOT NULL DEFAULT 0,
  updated_at          TEXT NOT NULL
);
