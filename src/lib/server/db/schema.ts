import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const COURSES = [
	'engenharia-computacao',
	'engenharia-producao',
	'engenharia-eletrica',
	'sistemas-informacao',
] as const;

export type Course = typeof COURSES[number];

export const players = sqliteTable('players', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	name: text('name').notNull(),
	course: text('course').notNull(),
	email: text('email'),
	email_verified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
	email_verified_at: integer('email_verified_at'),
	best_score: integer('best_score').notNull().default(0),
	play_count: integer('play_count').notNull().default(0),
	created_at: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
});

export const runs = sqliteTable('runs', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	player_id: text('player_id').notNull().references(() => players.id),
	score: integer('score').notNull(),
	duration_seconds: integer('duration_seconds').notNull(),
	ip_hash: text('ip_hash').notNull(),
	created_at: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
	submitted_at: integer('submitted_at'),
});

export const emailVerificationTokens = sqliteTable('email_verification_tokens', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	player_id: text('player_id').notNull().references(() => players.id),
	email: text('email').notNull(),
	token: text('token').notNull(),
	expires_at: integer('expires_at').notNull(),
	used_at: integer('used_at'),
});
