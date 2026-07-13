CREATE INDEX `account_emails_account_primary_verified_index`
  ON `account_emails` (`account_id`, `is_primary`, `is_verified`);--> statement-breakpoint

CREATE INDEX `runs_leaderboard_page_index`
  ON `runs` (`status`, `identity_kind`, `official_score`, `finished_at`);--> statement-breakpoint

CREATE INDEX `runs_leaderboard_version_page_index`
  ON `runs` (`status`, `identity_kind`, `leaderboard_version`, `official_score`, `finished_at`);--> statement-breakpoint

CREATE INDEX `runs_authenticated_best_run_index`
  ON `runs` (`status`, `identity_kind`, `account_id`, `official_score`, `finished_at`);--> statement-breakpoint

CREATE INDEX `runs_pending_account_version_index`
  ON `runs` (`account_id`, `status`, `leaderboard_version`, `submitted_at`, `started_at`);
--> statement-breakpoint

CREATE INDEX `runs_account_status_score_index`
  ON `runs` (`account_id`, `status`, `official_score`, `finished_at`);
