import { beforeEach, describe, expect, it } from 'vitest';
import type { PaginatedRuns } from '$lib/server/dto/ranking.dto';
import { callApi } from '$lib/server/testing/call-api';
import { resetDatabase } from '$lib/server/testing/reset-database';
import { GET as listPlayerRuns } from './+server';

const PLAYER_ID = '11111111-1111-4111-8111-111111111111';

describe('GET /api/player/[playerId]/runs', () => {
	beforeEach(async () => {
		await resetDatabase();
		await seedPlayerRuns();
	});

	async function seedPlayerRuns() {
		const { env } = await import('cloudflare:test');

		await env.D1.prepare(
			`
				insert into accounts (id, username, username_lower, course, created_at, updated_at)
				values (?, 'tester', 'tester', 'sistemas-informacao', ?, ?)
			`
		)
			.bind(PLAYER_ID, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
			.run();

		for (const run of [
			{
				id: 'run-newer-low',
				score: 1000,
				finishedAt: '2026-01-03T00:00:00.000Z'
			},
			{
				id: 'run-older-high',
				score: 5000,
				finishedAt: '2026-01-02T00:00:00.000Z'
			}
		]) {
			await env.D1.prepare(
				`
					insert into runs (
						id, account_id, status, identity_kind, leaderboard_name, leaderboard_course,
						leaderboard_version, seed, engine_version, tick_rate, config_json,
						submit_token_hash, started_at, submitted_at, finished_at, final_tick,
						official_score, official_duration_ticks, end_reason, input_count
					)
					values (
						?, ?, 'validated', 'authenticated', 'tester', 'sistemas-informacao',
						'1.0.0', 'seed', '1.0.0', 60, '{}',
						'token-hash', ?, ?, ?, 600,
						?, 600, 'death', 1
					)
				`
			)
				.bind(run.id, PLAYER_ID, run.finishedAt, run.finishedAt, run.finishedAt, run.score)
				.run();
		}
	}

	function fetchRuns(query: Record<string, string> = {}) {
		return callApi<PaginatedRuns>(listPlayerRuns, {
			method: 'GET',
			path: `/api/player/${PLAYER_ID}/runs`,
			params: { playerId: PLAYER_ID },
			query
		});
	}

	it('lists most recent runs by default', async () => {
		const res = await fetchRuns();

		expect(res.status).toBe(200);
		expect(res.body.sort).toBe('recent');
		expect(res.body.runs.map((run) => run.id)).toEqual(['run-newer-low', 'run-older-high']);
	});

	it('can sort runs by best score', async () => {
		const res = await fetchRuns({ sort: 'score' });

		expect(res.status).toBe(200);
		expect(res.body.sort).toBe('score');
		expect(res.body.runs.map((run) => run.id)).toEqual(['run-older-high', 'run-newer-low']);
	});
});
