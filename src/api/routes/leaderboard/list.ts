import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { getLeaderboardService } from '$lib/server/services/get-leaderboard.service';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import {
	errorResponseSchema,
	leaderboardQuerySchema,
	leaderboardResponseSchema
} from '$api/contracts/leaderboard';
import type { ApiEnv } from '$api/context';

const RECEIVING_STALE_MS = 10 * 60 * 1000;

export const listLeaderboardRoute = createRoute({
	method: 'get',
	path: '/api/leaderboard',
	tags: ['Leaderboard'],
	summary: 'Read a leaderboard page',
	request: { query: leaderboardQuerySchema },
	responses: {
		200: {
			content: { 'application/json': { schema: leaderboardResponseSchema } },
			description: 'A page of ranked entries.'
		},
		400: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Unknown mode, page, or course.'
		}
	}
});

export const listLeaderboardHandler: RouteHandler<typeof listLeaderboardRoute, ApiEnv> = async (
	c
) => {
	const { mode, page, version, course } = c.req.valid('query');
	const db = c.var.db;

	const result = await getLeaderboardService(db, mode, page, version, course, c.var.player?.id);

	// Runs whose validation never finished get another chance whenever the board
	// is read; the response does not wait on them.
	for (const entry of result.pendingEntries) {
		c.env.waitUntil(processRunValidationService(db, entry.runId));
	}
	c.env.waitUntil(
		RunRepository.markStaleReceivingRuns(
			db,
			new Date(Date.now() - RECEIVING_STALE_MS).toISOString()
		)
	);

	return c.json(result, 200);
};
