import { defineEndpoint } from '$api/endpoint';
import { leaderboardQuerySchema, leaderboardResponseSchema } from '$api/contracts/leaderboard';
import type { Course } from '$lib/constants';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { getLeaderboardService } from '$lib/server/services/get-leaderboard.service';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';

const RECEIVING_STALE_MS = 10 * 60 * 1000;

function withContractCourse<T extends { course: string }>(
	entry: T
): Omit<T, 'course'> & {
	course: Course;
} {
	return { ...entry, course: entry.course as Course };
}

export const listLeaderboard = defineEndpoint({
	method: 'GET',
	path: '/api/leaderboard',
	tags: ['Leaderboard'],
	summary: 'Read a leaderboard page',
	request: { query: leaderboardQuerySchema },
	response: { schema: leaderboardResponseSchema, description: 'A page of ranked entries.' },
	errors: { 400: 'Unknown mode, page, or course.' },

	async handler({ query, event }) {
		const { db, player } = event.locals;
		const result = await getLeaderboardService(
			db,
			query.mode,
			query.page,
			query.version,
			query.month,
			query.course,
			player?.id
		);

		// Runs whose validation never finished get another chance whenever the
		// board is read; the response does not wait on them.
		for (const entry of result.pendingEntries) {
			event.platform?.ctx.waitUntil(processRunValidationService(db, entry.runId));
		}
		event.platform?.ctx.waitUntil(
			RunRepository.markStaleReceivingRuns(
				db,
				new Date(Date.now() - RECEIVING_STALE_MS).toISOString()
			)
		);

		return {
			...result,
			entries: result.entries.map(withContractCourse),
			pendingEntries: result.pendingEntries.map(withContractCourse)
		};
	}
});
