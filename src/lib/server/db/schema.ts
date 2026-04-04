import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { COURSES } from '$lib/constants';

export { COURSES };
export type Course = (typeof COURSES)[number];

export const players = sqliteTable('players', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	name: text('name').notNull(),
	course: text('course').notNull(),
	email: text('email'),
	email_verified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
	email_verified_at: text('email_verified_at'),
	best_score: integer('best_score').notNull().default(0),
	play_count: integer('play_count').notNull().default(0),
	created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
	updated_at: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
});


// status: 'started' | 'submitted' | 'validated' | 'rejected'
//
// Fonte canônica da partida: seed + engine_version + config_json + inputs dos chunks.
// Snapshots e final_state_hash são derivados, mas persistidos para replay rápido e auditoria.

export const runs = sqliteTable('runs', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	player_id: text('player_id').references(() => players.id),
	status: text('status').notNull().default('started'),

	// parâmetros da simulação
	seed: text('seed').notNull(),
	engine_version: text('engine_version').notNull(),
	tick_rate: integer('tick_rate').notNull().default(60),
	config_json: text('config_json').notNull(),
	submit_token_hash: text('submit_token_hash').notNull(),

	// timestamps
	started_at: text('started_at').notNull().$defaultFn(() => new Date().toISOString()),
	submitted_at: text('submitted_at'),
	finished_at: text('finished_at'),

	// resultado oficial (calculado pelo servidor)
	final_tick: integer('final_tick'),
	official_score: integer('official_score'),
	official_duration_ticks: integer('official_duration_ticks'),
	end_reason: text('end_reason'),
	final_state_hash: text('final_state_hash'),

	// estado serializado (cache para replay rápido)
	// JSON blob compactado: EngineSnapshot[] (1 snapshot por segundo ~= a cada 60 ticks)
	state_snapshots_json: text('state_snapshots_json'),

	// telemetria do cliente (sem autoridade)
	client_score: integer('client_score'),
	client_duration_ms: integer('client_duration_ms'),

	// anti-cheat / validação
	suspicion_flags: text('suspicion_flags'),
	validation_error: text('validation_error'),

	// metadados
	input_mode: text('input_mode').notNull().default('full_submit'),
	input_count: integer('input_count').notNull().default(0),
	created_ip_hash: text('created_ip_hash'),
	user_agent: text('user_agent'),
});


// Inputs particionados em chunks enviados durante (ou ao final de) cada partida.
// A sequência completa de chunks é suficiente para re-simular a run do zero.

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
		// JSON com array de InputFrame: [{ tick, buttons }]
		payload_json: text('payload_json').notNull(),
		payload_hash: text('payload_hash'),
		created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
	},
	(table) => ({
		runChunkUnique: uniqueIndex('run_input_chunks_run_id_chunk_index_unique').on(
			table.run_id,
			table.chunk_index
		)
	})
);

export const follows = sqliteTable('follows', {
	id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
	follower_id: text('follower_id').notNull().references(() => players.id),
	followed_id: text('followed_id').notNull().references(() => players.id),
	created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
});

export const emailVerificationTokens = sqliteTable('email_verification_tokens', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	player_id: text('player_id')
		.notNull()
		.references(() => players.id),
	email: text('email').notNull(),
	token: text('token').notNull(),
	expires_at: text('expires_at').notNull(),
	used_at: text('used_at'),
});
