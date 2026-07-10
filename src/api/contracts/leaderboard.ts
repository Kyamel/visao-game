import { z } from '@hono/zod-openapi';
import { COURSES } from '$lib/constants';
import type { LeaderboardResponse, RankingEntry } from '$lib/server/dto/ranking.dto';

/** Compile-time proof that a schema and its DTO describe the same type. */
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;

export const leaderboardModeSchema = z
	.enum(['arcade', 'ranked', 'institutional'])
	.openapi({ description: 'Which board to read.', example: 'arcade' });

export const leaderboardQuerySchema = z.object({
	mode: leaderboardModeSchema.optional().default('arcade'),
	page: z.coerce.number().int().min(1).optional().default(1),
	version: z.string().min(1).optional().openapi({ description: 'Filter by leaderboard version.' }),
	course: z.enum(COURSES).optional().openapi({ description: 'Institutional board only.' })
});

export const validationStatusSchema = z.enum(['receiving', 'queued', 'processing', 'validated']);

export const rankingEntrySchema = z
	.object({
		rank: z.number().int().nullable(),
		playerId: z.string().nullable(),
		name: z.string(),
		course: z.string(),
		score: z.number().int(),
		verified: z.boolean(),
		institutional: z.boolean(),
		runId: z.string(),
		engineVersion: z.string(),
		leaderboardVersion: z.string(),
		leaderboardKind: z.enum(['anonymous', 'authenticated']),
		validationStatus: validationStatusSchema,
		isPlaying: z.boolean()
	})
	.openapi('RankingEntry');

export const leaderboardResponseSchema = z
	.object({
		mode: leaderboardModeSchema,
		version: z.string().nullable(),
		availableVersions: z.array(z.string()),
		entries: z.array(rankingEntrySchema),
		pendingEntries: z.array(rankingEntrySchema),
		total: z.number().int(),
		page: z.number().int(),
		perPage: z.number().int()
	})
	.openapi('LeaderboardResponse');

export const errorResponseSchema = z.object({ message: z.string() }).openapi('ErrorResponse');

export type LeaderboardEntryContractCheck = Exact<z.infer<typeof rankingEntrySchema>, RankingEntry>;
export type LeaderboardResponseContractCheck = Exact<
	z.infer<typeof leaderboardResponseSchema>,
	LeaderboardResponse
>;
