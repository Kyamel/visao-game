import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import { runs } from '$lib/server/db/schema';
import type { LeaderboardResponse } from '$lib/server/dto/ranking.dto';
import { callApi } from '$lib/server/testing/call-api';
import { resetDatabase } from '$lib/server/testing/reset-database';
import {
	ANONYMOUS_PROFILE,
	SEED_SHORT_RUN,
	claimFrom,
	playToDeath,
	seedRun,
	testDb
} from '$lib/server/testing/run-fixtures';
import { POST as submitRun } from '../run/submit/+server';
import { GET as getLeaderboard } from './+server';

const IDLE_INPUTS = [{ tick: 0, buttons: 0 }];

/**
 * Contract for GET /api/leaderboard.
 *
 * These assertions have now survived three implementations — a hand-written
 * SvelteKit handler, a Hono route, and `defineEndpoint` — without a single one
 * changing. Only the target passed to `callApi` moved. That is what the driver
 * was for.
 */
describe('GET /api/leaderboard', () => {
	let db: Db;

	beforeEach(async () => {
		await resetDatabase();
		db = await testDb();
	});

	async function playValidatedRun(name: string, seed = SEED_SHORT_RUN) {
		const { runId, submitToken, ctx } = await seedRun(db, { seed });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);

		const res = await callApi(submitRun, {
			method: 'POST',
			path: '/api/run/submit',
			body: {
				runId,
				submitToken,
				finalTick: authoritative.finalTick,
				inputs: IDLE_INPUTS,
				anonymousProfile: { ...ANONYMOUS_PROFILE, name },
				clientSummary: claimFrom(authoritative)
			}
		});
		expect(res.body).toMatchObject({ success: true, validated: true });

		return authoritative;
	}

	function fetchLeaderboard(query: Record<string, string> = {}) {
		return callApi<LeaderboardResponse>(getLeaderboard, {
			method: 'GET',
			path: '/api/leaderboard',
			query
		});
	}

	it('returns an empty arcade board by default', async () => {
		const res = await fetchLeaderboard();

		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({ mode: 'arcade', page: 1, total: 0 });
		expect(res.body.entries).toEqual([]);
	});

	it('lists a validated run with its official score', async () => {
		const authoritative = await playValidatedRun('Alice');

		const res = await fetchLeaderboard();

		expect(res.body.total).toBe(1);
		expect(res.body.entries).toHaveLength(1);
		expect(res.body.entries[0]).toMatchObject({
			rank: 1,
			name: 'Alice',
			score: authoritative.score,
			leaderboardKind: 'anonymous',
			validationStatus: 'validated',
			verified: false
		});
	});

	it('ranks the higher score first', async () => {
		// SEED_LONG_RUN scores far above SEED_SHORT_RUN when played idle.
		await playValidatedRun('Alice', SEED_SHORT_RUN);
		await playValidatedRun('Bob', '00000006'); // idle score ~10385

		const res = await fetchLeaderboard();

		expect(res.body.entries).toHaveLength(2);
		expect(res.body.entries[0].name).toBe('Bob');
		expect(res.body.entries[1].name).toBe('Alice');
		expect(res.body.entries[0].score).toBeGreaterThan(res.body.entries[1].score);
		expect(res.body.entries.map((e) => e.rank)).toEqual([1, 2]);
	});

	it('keeps the real total when the requested page is past the last entry', async () => {
		await playValidatedRun('Alice');

		const res = await fetchLeaderboard({ page: '2' });

		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({ page: 2, perPage: 50, total: 1 });
		expect(res.body.entries).toEqual([]);
	});

	it('keeps anonymous runs out of the ranked board', async () => {
		await playValidatedRun('Alice');

		const arcade = await fetchLeaderboard({ mode: 'arcade' });
		const ranked = await fetchLeaderboard({ mode: 'ranked' });

		expect(arcade.body.entries).toHaveLength(1);
		expect(ranked.body.entries).toEqual([]);
	});

	it('rejects an unknown mode', async () => {
		const res = await fetchLeaderboard({ mode: 'nonsense' });

		expect(res.status).toBe(400);
	});

	it('exposes the leaderboard versions that have runs', async () => {
		await playValidatedRun('Alice');

		const res = await fetchLeaderboard();

		expect(res.body.availableVersions.length).toBeGreaterThan(0);
	});

	it('filters the board by finish month while defaulting to all months', async () => {
		await playValidatedRun('June');
		await db
			.update(runs)
			.set({ finished_at: '2026-06-15T12:00:00.000Z' })
			.where(eq(runs.leaderboard_name, 'June'));

		await playValidatedRun('July');
		await db
			.update(runs)
			.set({ finished_at: '2026-07-15T12:00:00.000Z' })
			.where(eq(runs.leaderboard_name, 'July'));

		const all = await fetchLeaderboard();
		expect(all.body.total).toBe(2);
		expect(all.body.month).toBeNull();
		expect(all.body.availableMonths).toEqual(['2026-07', '2026-06']);

		const july = await fetchLeaderboard({ month: '2026-07' });
		expect(july.body).toMatchObject({ month: '2026-07', total: 1 });
		expect(july.body.entries.map((entry) => entry.name)).toEqual(['July']);
	});
});
