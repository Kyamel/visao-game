CREATE TABLE IF NOT EXISTS `rate_limit_attempts` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `namespace` TEXT NOT NULL,
  `key_hash` TEXT NOT NULL,
  `attempted_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `rate_limit_attempts_namespace_key_hash_attempted_at_index`
  ON `rate_limit_attempts` (`namespace`, `key_hash`, `attempted_at`);
