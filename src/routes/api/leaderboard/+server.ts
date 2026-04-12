import { json, error } from '@sveltejs/kit';
import { getLeaderboardService } from '$lib/server/services/get-leaderboard.service';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import { RunRepository } from '$lib/server/repositories/run-repository';

const RECEIVING_STALE_MS = 10 * 60 * 1000;

export async function GET({ url, locals, platform }) {
	const mode = (url.searchParams.get('mode') ?? 'arcade') as 'arcade' | 'ranked' | 'institutional';
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const version = url.searchParams.get('version');
	const course = url.searchParams.get('course');
	try {
		const result = await getLeaderboardService(
			locals.db,
			mode,
			page,
			version,
			course,
			locals.player?.id
		);
		for (const entry of result.pendingEntries) {
			platform?.ctx.waitUntil(processRunValidationService(locals.db, entry.runId));
		}
		platform?.ctx.waitUntil(
			RunRepository.markStaleReceivingRuns(
				locals.db,
				new Date(Date.now() - RECEIVING_STALE_MS).toISOString()
			)
		);
		return json(result);
	} catch (err: unknown) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
