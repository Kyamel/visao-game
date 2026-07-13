import { z } from 'zod';
import { COURSES } from '$lib/constants';
import { named } from '$api/openapi';
import type { LeaderboardResponse, RankingEntry } from '$lib/server/dto/ranking.dto';

/** Compile-time proof that a schema and its DTO describe the same type. */
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;

export const leaderboardModeSchema = z
	.enum(['arcade', 'ranked', 'institutional'])
	.describe('Which board to read.');

export const leaderboardQuerySchema = z.object({
	mode: leaderboardModeSchema.optional().default('arcade'),
	page: z.coerce.number().int().min(1).optional().default(1),
	version: z.string().min(1).optional().describe('Filter by leaderboard version.'),
	month: z
		.string()
		.regex(/^\d{4}-(0[1-9]|1[0-2])$/)
		.optional()
		.describe('Filter by run finish month in YYYY-MM format.'),
	course: z.enum(COURSES).optional().describe('Institutional board only.')
});

export const validationStatusSchema = z.enum(['receiving', 'queued', 'processing', 'validated']);

export const rankingEntrySchema = named(
	z.object({
		rank: z.number().int().nullable(),
		playerId: z.string().nullable(),
		name: z.string(),
		course: z.enum(COURSES),
		score: z.number().int(),
		verified: z.boolean(),
		institutional: z.boolean(),
		runId: z.string(),
		engineVersion: z.string(),
		leaderboardVersion: z.string(),
		leaderboardKind: z.enum(['anonymous', 'authenticated']),
		validationStatus: validationStatusSchema,
		isPlaying: z.boolean()
	}),
	'RankingEntry'
);

export const leaderboardResponseSchema = named(
	z.object({
		mode: leaderboardModeSchema,
		version: z.string().nullable(),
		month: z.string().nullable(),
		availableVersions: z.array(z.string()),
		availableMonths: z.array(z.string()),
		entries: z.array(rankingEntrySchema),
		pendingEntries: z.array(rankingEntrySchema),
		total: z.number().int(),
		page: z.number().int(),
		perPage: z.number().int()
	}),
	'LeaderboardResponse'
);

export type LeaderboardEntryContractCheck = Exact<z.infer<typeof rankingEntrySchema>, RankingEntry>;
export type LeaderboardResponseContractCheck = Exact<
	z.infer<typeof leaderboardResponseSchema>,
	LeaderboardResponse
>;
