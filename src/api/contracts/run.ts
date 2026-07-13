import { z } from 'zod';
import { COURSES } from '$lib/constants';
import { named } from '$api/openapi';
import { EndReason } from 'visao-engine/types';
import { rankingEntrySchema, validationStatusSchema } from './leaderboard';
import type {
	CreateRunResponse,
	RunChunkResponse,
	RunRanksResponse,
	SubmitRunResponse
} from '$lib/server/dto/run.dto';
import type {
	FollowerEntry,
	FollowingEntry,
	MyRankResponse,
	PaginatedRuns,
	PlayerProfile
} from '$lib/server/dto/ranking.dto';

type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;

const engineConfigSchema = z
	.object({
		tickRate: z.number(),
		worldWidth: z.number(),
		worldHeight: z.number(),
		playerLives: z.number()
	})
	.loose();

export const createRunResponseSchema = named(
	z.object({
		runId: z.string(),
		seed: z.string(),
		engineVersion: z.string(),
		leaderboardVersion: z.string(),
		tickRate: z.number(),
		config: engineConfigSchema,
		submitToken: z.string(),
		startedAt: z.string()
	}),
	'CreateRunResponse'
);

export const submitRunResultSchema = named(
	z.object({
		runId: z.string(),
		score: z.number(),
		arcadeRank: z.number().nullable(),
		rankedRank: z.number().nullable(),
		institutionalRank: z.number().nullable(),
		bestRankedScore: z.number().nullable(),
		reason: z.string(),
		durationTicks: z.number(),
		verified: z.boolean(),
		leaderboardKind: z.enum(['anonymous', 'authenticated']),
		playerId: z.string().nullable(),
		validationStatus: validationStatusSchema,
		queueDepth: z.number()
	}),
	'SubmitRunResult'
);

export const submitRunResponseSchema = named(
	z.union([
		z.object({ success: z.literal(false), validated: z.literal(false), reason: z.string() }),
		z.object({ success: z.literal(true), validated: z.boolean(), result: submitRunResultSchema })
	]),
	'SubmitRunResponse'
);

export const runChunkResponseSchema = named(
	z.union([
		z.object({ success: z.literal(false), reason: z.string() }),
		z.object({
			success: z.literal(true),
			runId: z.string(),
			acceptedChunkIndex: z.number(),
			lastValidatedTick: z.number(),
			validationStatus: z.enum(['receiving', 'validated'])
		})
	]),
	'RunChunkResponse'
);

export const runRanksResponseSchema = named(
	z.union([
		z.object({ ready: z.literal(false) }),
		z.object({
			ready: z.literal(true),
			arcadeRank: z.number().nullable(),
			rankedRank: z.number().nullable(),
			institutionalRank: z.number().nullable(),
			bestRankedScore: z.number().nullable(),
			verified: z.boolean()
		})
	]),
	'RunRanksResponse'
);

export const myRankResponseSchema = named(
	z.object({
		runId: z.string(),
		playerId: z.string().nullable(),
		arcadeRank: z.number().nullable(),
		rankedRank: z.number().nullable(),
		institutionalRank: z.number().nullable()
	}),
	'MyRankResponse'
);

export const replayResponseSchema = named(
	z.object({
		runId: z.string(),
		seed: z.string(),
		engineVersion: z.string(),
		config: engineConfigSchema,
		inputs: z.array(z.object({ tick: z.number().int(), buttons: z.number().int() })),
		finalTick: z.number(),
		score: z.number(),
		endReason: z.enum([EndReason.Death, EndReason.Finished, EndReason.Timeout]),
		playerName: z.string().nullable(),
		course: z.string().nullable()
	}),
	'ReplayResponse'
);

const followEntryBase = rankingEntrySchema.extend({ followedAt: z.string() });

export const followersResponseSchema = named(
	z.object({ followers: z.array(followEntryBase.extend({ isFollowing: z.boolean() })) }),
	'FollowersResponse'
);

export const followingResponseSchema = named(
	z.object({ following: z.array(followEntryBase) }),
	'FollowingResponse'
);

export const runSummarySchema = z.object({
	id: z.string(),
	score: z.number(),
	durationSecs: z.number(),
	endReason: z.string(),
	finishedAt: z.string(),
	engineVersion: z.string(),
	leaderboardVersion: z.string(),
	leaderboardKind: z.enum(['anonymous', 'authenticated']),
	validationStatus: validationStatusSchema,
	institutional: z.boolean()
});

export const paginatedRunsSchema = named(
	z.object({
		runs: z.array(runSummarySchema),
		total: z.number(),
		page: z.number(),
		perPage: z.number(),
		sort: z.enum(['recent', 'score'])
	}),
	'PaginatedRuns'
);

export const playerProfileSchema = named(
	z.object({
		id: z.string(),
		name: z.string(),
		course: z.enum(COURSES),
		email: z.string().nullable(),
		emailVerified: z.boolean(),
		institutional: z.boolean(),
		bestScore: z.number(),
		avgScore: z.number(),
		totalPlaytimeSecs: z.number(),
		playCount: z.number(),
		rankRanked: z.number().nullable(),
		rankInstitutional: z.number().nullable(),
		followerCount: z.number(),
		isFollowing: z.boolean()
	}),
	'PlayerProfile'
);

export const followMutationSchema = z.object({ followedId: z.uuid() });
export const followResultSchema = named(z.object({ following: z.boolean() }), 'FollowResult');

export const bugReportSchema = z.object({
	runId: z.string().max(64),
	status: z.number().int().min(100).max(599),
	responseHeaders: z.record(z.string(), z.string()).default({}),
	payload: z.unknown()
});
export const bugReportResponseSchema = named(
	z.object({ received: z.literal(true) }),
	'BugReportResponse'
);

export const runIdParamSchema = z.object({ runId: z.string() });
export const playerIdParamSchema = z.object({ playerId: z.string() });
export const myRankQuerySchema = z.object({ runId: z.uuid() });
export const playerRunsQuerySchema = z.object({
	page: z.coerce.number().int().min(1).optional().default(1),
	perPage: z.coerce.number().int().min(1).max(100).optional().default(50),
	sort: z.enum(['recent', 'score']).optional().default('recent')
});

// Compile-time proof the schemas describe the DTOs. `PlayerProfile` and the
// follow/paginated shapes carry extra fields the routes add, so those are
// checked structurally rather than for exact equality.
export type _CreateRun = Exact<z.infer<typeof createRunResponseSchema>, CreateRunResponse>;
export type _Submit = Exact<z.infer<typeof submitRunResponseSchema>, SubmitRunResponse>;
export type _Chunk = Exact<z.infer<typeof runChunkResponseSchema>, RunChunkResponse>;
export type _Ranks = Exact<z.infer<typeof runRanksResponseSchema>, RunRanksResponse>;
export type _MyRank = Exact<z.infer<typeof myRankResponseSchema>, MyRankResponse>;
export type _Paginated = Exact<z.infer<typeof paginatedRunsSchema>, PaginatedRuns>;
export type _Profile = z.infer<typeof playerProfileSchema> extends PlayerProfile ? true : never;
export type _Follower = z.infer<
	typeof followersResponseSchema
>['followers'][number] extends FollowerEntry & { isFollowing: boolean }
	? true
	: never;
export type _Following = z.infer<
	typeof followingResponseSchema
>['following'][number] extends FollowingEntry
	? true
	: never;
