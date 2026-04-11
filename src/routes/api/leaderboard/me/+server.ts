import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { getMyRankService } from '$lib/server/services/get-leaderboard.service';

const querySchema = z.object({ runId: z.uuid() });

export async function GET({ url, locals }) {
	const runId = url.searchParams.get('runId');
	if (!runId) throw error(400, 'runId required');

	try {
		querySchema.parse({ runId });
		const result = await getMyRankService(locals.db, runId);
		return json(result);
	} catch (err: unknown) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid runId');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
