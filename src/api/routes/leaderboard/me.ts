import { defineEndpoint } from '$api/endpoint';
import { myRankQuerySchema, myRankResponseSchema } from '$api/contracts/run';
import { getMyRankService } from '$lib/server/services/get-leaderboard.service';

export const myRank = defineEndpoint({
	method: 'GET',
	path: '/api/leaderboard/me',
	tags: ['Leaderboard'],
	summary: 'The ranks for one of my runs',
	request: { query: myRankQuerySchema },
	response: { schema: myRankResponseSchema, description: 'Ranks for the run.' },
	errors: { 400: 'Missing or invalid runId.' },

	async handler({ query, event }) {
		return getMyRankService(event.locals.db, query.runId);
	}
});
