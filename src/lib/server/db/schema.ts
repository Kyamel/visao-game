import { integer, sqliteTable, text, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { COURSES } from '$lib/constants';

export { COURSES };
export type Course = (typeof COURSES)[number];

const nowIso = () => new Date().toISOString();

export const accounts = sqliteTable(
	'accounts',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		username: text('username').notNull(),
		username_lower: text('username_lower').notNull(),
		course: text('course').notNull(),
		created_at: text('created_at').notNull().$defaultFn(nowIso),
		updated_at: text('updated_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		usernameLowerUnique: uniqueIndex('accounts_username_lower_unique').on(table.username_lower)
	})
);

export const accountCredentials = sqliteTable('account_credentials', {
	account_id: text('account_id')
		.primaryKey()
		.references(() => accounts.id),
	password_hash: text('password_hash').notNull(),
	created_at: text('created_at').notNull().$defaultFn(nowIso),
	updated_at: text('updated_at').notNull().$defaultFn(nowIso)
});

export const accountEmails = sqliteTable(
	'account_emails',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		account_id: text('account_id')
			.notNull()
			.references(() => accounts.id),
		email: text('email').notNull(),
		email_normalized: text('email_normalized').notNull(),
		is_primary: integer('is_primary', { mode: 'boolean' }).notNull().default(true),
		is_verified: integer('is_verified', { mode: 'boolean' }).notNull().default(false),
		verified_at: text('verified_at'),
		created_at: text('created_at').notNull().$defaultFn(nowIso),
		updated_at: text('updated_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		emailNormalizedUnique: uniqueIndex('account_emails_email_normalized_unique').on(
			table.email_normalized
		),
		accountIdIndex: index('account_emails_account_id_index').on(table.account_id),
		accountPrimaryVerifiedIndex: index('account_emails_account_primary_verified_index').on(
			table.account_id,
			table.is_primary,
			table.is_verified
		)
	})
);

export const authSessions = sqliteTable(
	'auth_sessions',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		account_id: text('account_id')
			.notNull()
			.references(() => accounts.id),
		token_hash: text('token_hash').notNull(),
		expires_at: text('expires_at').notNull(),
		ip_hash: text('ip_hash'),
		user_agent: text('user_agent'),
		created_at: text('created_at').notNull().$defaultFn(nowIso),
		last_seen_at: text('last_seen_at').notNull().$defaultFn(nowIso),
		revoked_at: text('revoked_at'),
		/**
		 * Set only when this session's refresh token was rotated, pointing at its
		 * successor. That is what separates a rotation from a deliberate logout,
		 * and therefore a racing request from a stolen token.
		 */
		replaced_by_id: text('replaced_by_id')
	},
	(table) => ({
		tokenHashUnique: uniqueIndex('auth_sessions_token_hash_unique').on(table.token_hash),
		accountIdIndex: index('auth_sessions_account_id_index').on(table.account_id)
	})
);

export const emailVerificationTokens = sqliteTable(
	'email_verification_tokens',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		account_email_id: text('account_email_id')
			.notNull()
			.references(() => accountEmails.id),
		token_hash: text('token_hash').notNull(),
		expires_at: text('expires_at').notNull(),
		used_at: text('used_at'),
		created_at: text('created_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		tokenHashUnique: uniqueIndex('email_verification_tokens_token_hash_unique').on(
			table.token_hash
		),
		accountEmailIdIndex: index('email_verification_tokens_account_email_id_index').on(
			table.account_email_id
		)
	})
);

export const passwordResetTokens = sqliteTable(
	'password_reset_tokens',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		account_email_id: text('account_email_id')
			.notNull()
			.references(() => accountEmails.id),
		token_hash: text('token_hash').notNull(),
		expires_at: text('expires_at').notNull(),
		used_at: text('used_at'),
		created_at: text('created_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		tokenHashUnique: uniqueIndex('password_reset_tokens_token_hash_unique').on(table.token_hash),
		accountEmailIdIndex: index('password_reset_tokens_account_email_id_index').on(
			table.account_email_id
		)
	})
);

export const knownLoginDevices = sqliteTable(
	'known_login_devices',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		account_id: text('account_id')
			.notNull()
			.references(() => accounts.id),
		device_hash: text('device_hash').notNull(),
		device_label: text('device_label').notNull(),
		user_agent: text('user_agent'),
		last_ip_hash: text('last_ip_hash'),
		first_seen_at: text('first_seen_at').notNull().$defaultFn(nowIso),
		last_seen_at: text('last_seen_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		accountIdIndex: index('known_login_devices_account_id_index').on(table.account_id),
		accountDeviceUnique: uniqueIndex('known_login_devices_account_device_unique').on(
			table.account_id,
			table.device_hash
		)
	})
);

export const failedLoginAttempts = sqliteTable(
	'failed_login_attempts',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		login_lower: text('login_lower').notNull(),
		attempted_at: text('attempted_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		loginLowerIndex: index('failed_login_attempts_login_lower_index').on(table.login_lower)
	})
);

export const runs = sqliteTable(
	'runs',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		account_id: text('account_id').references(() => accounts.id),
		status: text('status').notNull().default('started'),
		identity_kind: text('identity_kind').notNull().default('anonymous'),
		leaderboard_name: text('leaderboard_name'),
		leaderboard_course: text('leaderboard_course'),
		leaderboard_version: text('leaderboard_version').notNull(),
		seed: text('seed').notNull(),
		engine_version: text('engine_version').notNull(),
		tick_rate: integer('tick_rate').notNull().default(60),
		config_json: text('config_json').notNull(),
		submit_token_hash: text('submit_token_hash').notNull(),
		started_at: text('started_at').notNull().$defaultFn(nowIso),
		submitted_at: text('submitted_at'),
		validation_started_at: text('validation_started_at'),
		last_chunk_received_at: text('last_chunk_received_at'),
		last_validated_chunk_index: integer('last_validated_chunk_index'),
		last_validated_tick: integer('last_validated_tick'),
		finished_at: text('finished_at'),
		final_tick: integer('final_tick'),
		official_score: integer('official_score'),
		official_duration_ticks: integer('official_duration_ticks'),
		end_reason: text('end_reason'),
		final_state_hash: text('final_state_hash'),
		client_score: integer('client_score'),
		client_duration_ms: integer('client_duration_ms'),
		suspicion_flags: text('suspicion_flags'),
		validation_error: text('validation_error'),
		input_count: integer('input_count').notNull().default(0),
		created_ip_hash: text('created_ip_hash'),
		user_agent: text('user_agent'),
		kill_stats_json: text('kill_stats_json')
	},
	(table) => ({
		accountIdIndex: index('runs_account_id_index').on(table.account_id),
		accountStatusFinishedIndex: index('runs_account_status_finished_index').on(
			table.account_id,
			table.status,
			table.finished_at
		),
		accountStatusScoreIndex: index('runs_account_status_score_index').on(
			table.account_id,
			table.status,
			table.official_score,
			table.finished_at
		),
		statusScoreIndex: index('runs_status_score_index').on(table.status, table.official_score),
		leaderboardVersionIndex: index('runs_leaderboard_version_index').on(table.leaderboard_version),
		identityKindIndex: index('runs_identity_kind_index').on(table.identity_kind),
		leaderboardPageIndex: index('runs_leaderboard_page_index').on(
			table.status,
			table.identity_kind,
			table.official_score,
			table.finished_at
		),
		leaderboardVersionPageIndex: index('runs_leaderboard_version_page_index').on(
			table.status,
			table.identity_kind,
			table.leaderboard_version,
			table.official_score,
			table.finished_at
		),
		leaderboardMonthPageIndex: index('runs_leaderboard_month_page_index').on(
			table.status,
			table.identity_kind,
			table.finished_at,
			table.official_score
		),
		leaderboardVersionMonthPageIndex: index('runs_leaderboard_version_month_page_index').on(
			table.status,
			table.identity_kind,
			table.leaderboard_version,
			table.finished_at,
			table.official_score
		),
		authenticatedBestRunIndex: index('runs_authenticated_best_run_index').on(
			table.status,
			table.identity_kind,
			table.account_id,
			table.official_score,
			table.finished_at
		),
		pendingAccountVersionIndex: index('runs_pending_account_version_index').on(
			table.account_id,
			table.status,
			table.leaderboard_version,
			table.submitted_at,
			table.started_at
		),
		createdIpStartedAtIndex: index('runs_created_ip_started_at_index').on(
			table.created_ip_hash,
			table.started_at
		),
		createdIpSubmittedAtIndex: index('runs_created_ip_submitted_at_index').on(
			table.created_ip_hash,
			table.submitted_at
		)
	})
);

export const runInputChunks = sqliteTable(
	'run_input_chunks',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		run_id: text('run_id')
			.notNull()
			.references(() => runs.id),
		chunk_index: integer('chunk_index').notNull(),
		from_tick: integer('from_tick').notNull(),
		to_tick: integer('to_tick').notNull(),
		input_count: integer('input_count').notNull(),
		payload_json: text('payload_json').notNull(),
		created_at: text('created_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		runChunkUnique: uniqueIndex('run_input_chunks_run_id_chunk_index_unique').on(
			table.run_id,
			table.chunk_index
		)
	})
);

export const runValidationCheckpoints = sqliteTable(
	'run_validation_checkpoints',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		run_id: text('run_id')
			.notNull()
			.references(() => runs.id),
		chunk_index: integer('chunk_index').notNull(),
		from_tick: integer('from_tick').notNull(),
		to_tick: integer('to_tick').notNull(),
		score: integer('score').notNull(),
		end_reason: text('end_reason').notNull(),
		final_state_hash: text('final_state_hash').notNull(),
		world_snapshot_json: text('world_snapshot_json').notNull(),
		created_at: text('created_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		runChunkUnique: uniqueIndex('run_validation_checkpoints_run_chunk_unique').on(
			table.run_id,
			table.chunk_index
		),
		runIdIndex: index('run_validation_checkpoints_run_id_index').on(table.run_id)
	})
);

export const accountFollows = sqliteTable(
	'account_follows',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		follower_account_id: text('follower_account_id')
			.notNull()
			.references(() => accounts.id),
		followed_account_id: text('followed_account_id')
			.notNull()
			.references(() => accounts.id),
		created_at: text('created_at').notNull().$defaultFn(nowIso)
	},
	(table) => ({
		followedAccountIdIndex: index('account_follows_followed_account_id_index').on(
			table.followed_account_id
		),
		pairUnique: uniqueIndex('account_follows_pair_unique').on(
			table.follower_account_id,
			table.followed_account_id
		)
	})
);

/**
 * Estatísticas acumuladas de kills por conta — base para conquistas.
 * Uma linha por account_id, atualizada (upsert) a cada run validada >= v1.2.0.
 */
export const accountKillStats = sqliteTable('account_kill_stats', {
	account_id: text('account_id')
		.primaryKey()
		.references(() => accounts.id),
	fighter_kills: integer('fighter_kills').notNull().default(0),
	asteroid_kills: integer('asteroid_kills').notNull().default(0),
	golden_asteroid_kills: integer('golden_asteroid_kills').notNull().default(0),
	kamikaze_kills: integer('kamikaze_kills').notNull().default(0),
	ghost_kills: integer('ghost_kills').notNull().default(0),
	boss_kills: integer('boss_kills').notNull().default(0),
	destroyer_kills: integer('destroyer_kills').notNull().default(0),
	kamikaze_boss_kills: integer('kamikaze_boss_kills').notNull().default(0),
	updated_at: text('updated_at').notNull().$defaultFn(nowIso)
});
