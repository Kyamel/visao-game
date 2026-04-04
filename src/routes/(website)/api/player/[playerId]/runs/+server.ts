import { json, error } from '@sveltejs/kit';
import { RunRepository } from '$lib/server/repositories/run-repository';
import type { PaginatedRuns } from '$lib/server/dto/ranking.dto';

const PER_PAGE = 50;

export async function GET({ params, url, locals }) {
	const { playerId } = params;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const offset = (page - 1) * PER_PAGE;

	const tickRate = 60;

	const [rows, total] = await Promise.all([
		RunRepository.findByPlayerId(locals.db, playerId, PER_PAGE, offset),
		RunRepository.countByPlayerId(locals.db, playerId)
	]);

	const result: PaginatedRuns = {
		runs: rows.map((r) => ({
			id: r.id,
			score: r.official_score ?? 0,
			durationSecs: Math.floor((r.official_duration_ticks ?? 0) / tickRate),
			endReason: r.end_reason ?? 'unknown',
			finishedAt: r.finished_at ?? r.started_at,
			engineVersion: r.engine_version
		})),
		total,
		page,
		perPage: PER_PAGE
	};

	return json(result);
}
