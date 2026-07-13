CREATE INDEX `runs_leaderboard_month_page_index`
  ON `runs` (`status`, `identity_kind`, `finished_at`, `official_score`);--> statement-breakpoint

CREATE INDEX `runs_leaderboard_version_month_page_index`
  ON `runs` (`status`, `identity_kind`, `leaderboard_version`, `finished_at`, `official_score`);
