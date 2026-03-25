import { json, error } from '@sveltejs/kit';
import { getLeaderboardService } from '$lib/server/services/get-leaderboard.service';

export async function GET({ url, locals }) {
	const mode = url.searchParams.get('mode') ?? 'geral';
	try {
		const result = await getLeaderboardService(locals.db, mode);
		return json(result);
	} catch (err: unknown) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
