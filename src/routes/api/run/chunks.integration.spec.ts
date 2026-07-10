import { beforeEach, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:test';
import { RunRejectionReason } from '$lib/types';
import type { Db } from '$lib/server/db/client';
import { callApi } from '$lib/server/testing/call-api';
import {
	ANONYMOUS_PROFILE,
	CHUNK_SIZE,
	HELD_BUTTON_INPUTS,
	SEED_LONG_RUN,
	claimFrom,
	playToDeath,
	seedRun,
	testDb
} from '$lib/server/testing/run-fixtures';
import { POST as uploadChunk } from './[runId]/chunks/+server';
import { POST as submitRun } from './submit/+server';

type ChunkBody =
	| { success: false; reason: string }
	| { success: true; runId: string; acceptedChunkIndex: number; lastValidatedTick: number };

async function postChunk(runId: string, body: unknown) {
	return callApi<ChunkBody>(uploadChunk, {
		method: 'POST',
		path: `/api/run/${runId}/chunks`,
		params: { runId },
		body
	});
}

/** Frames of the full log that belong to `(fromTick..toTick]`, inclusive of both ends. */
function framesIn(fromTick: number, toTick: number) {
	return HELD_BUTTON_INPUTS.filter((f) => f.tick >= fromTick && f.tick <= toTick);
}

/** Effective button state entering a chunk — the last change at or before `fromTick`. */
function buttonsEntering(fromTick: number) {
	let buttons = 0;
	for (const f of HELD_BUTTON_INPUTS) {
		if (f.tick < fromTick) buttons = f.buttons;
	}
	return buttons;
}

describe('POST /api/run/[runId]/chunks', () => {
	let db: Db;

	beforeEach(async () => {
		db = await testDb();
	});

	it('reproduces the monolithic simulation when a button is held across a chunk boundary', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_LONG_RUN });
		const authoritative = playToDeath(ctx, HELD_BUTTON_INPUTS);

		// Sanity: the fixture must actually straddle the boundary and leave a tail.
		expect(authoritative.finalTick).toBeGreaterThan(2 * CHUNK_SIZE);

		const chunkOne = await postChunk(runId, {
			submitToken,
			chunkIndex: 0,
			fromTick: 0,
			toTick: CHUNK_SIZE,
			initialButtons: 0,
			inputs: framesIn(0, CHUNK_SIZE)
		});
		expect(chunkOne.body).toMatchObject({ success: true, acceptedChunkIndex: 0 });

		// Button 1 is still down here; `initialButtons` is what carries it over.
		expect(buttonsEntering(CHUNK_SIZE)).toBe(1);

		const chunkTwo = await postChunk(runId, {
			submitToken,
			chunkIndex: 1,
			fromTick: CHUNK_SIZE,
			toTick: 2 * CHUNK_SIZE,
			initialButtons: buttonsEntering(CHUNK_SIZE),
			inputs: framesIn(CHUNK_SIZE + 1, 2 * CHUNK_SIZE)
		});
		expect(chunkTwo.body).toMatchObject({ success: true, acceptedChunkIndex: 1 });

		const res = await callApi<{ success: boolean; validated: boolean }>(submitRun, {
			method: 'POST',
			path: '/api/run/submit',
			body: {
				runId,
				submitToken,
				finalTick: authoritative.finalTick,
				inputs: HELD_BUTTON_INPUTS,
				anonymousProfile: ANONYMOUS_PROFILE,
				clientSummary: claimFrom(authoritative)
			}
		});

		expect(res.body).toMatchObject({ success: true, validated: true });

		// The whole point: resuming from a checkpoint must land on exactly the same
		// score and state hash as simulating the run in one pass.
		const row = await env.D1.prepare(
			'select official_score, final_tick, final_state_hash from runs where id = ?'
		)
			.bind(runId)
			.first<{ official_score: number; final_tick: number; final_state_hash: string }>();

		expect(row?.official_score).toBe(authoritative.score);
		expect(row?.final_tick).toBe(authoritative.finalTick);
		expect(row?.final_state_hash).toBe(authoritative.hash);
	});

	it('rejects a chunk that arrives out of order', async () => {
		const { runId, submitToken } = await seedRun(db, { seed: SEED_LONG_RUN });

		const res = await postChunk(runId, {
			submitToken,
			chunkIndex: 1,
			fromTick: CHUNK_SIZE,
			toTick: 2 * CHUNK_SIZE,
			initialButtons: 0,
			inputs: []
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({
			success: false,
			reason: RunRejectionReason.OutOfOrderChunk
		});
	});

	it('rejects a chunk that leaves a tick gap', async () => {
		const { runId, submitToken } = await seedRun(db, { seed: SEED_LONG_RUN });

		const res = await postChunk(runId, {
			submitToken,
			chunkIndex: 0,
			fromTick: 100,
			toTick: 400,
			initialButtons: 0,
			inputs: []
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ success: false, reason: RunRejectionReason.ChunkGap });
	});

	it('rejects a chunk wider than the per-chunk tick cap', async () => {
		const { runId, submitToken } = await seedRun(db, { seed: SEED_LONG_RUN });

		const res = await postChunk(runId, {
			submitToken,
			chunkIndex: 0,
			fromTick: 0,
			toTick: 700, // cap is tickRate * 11 = 660
			initialButtons: 0,
			inputs: framesIn(0, 700)
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ success: false, reason: RunRejectionReason.ChunkTooLarge });
	});

	it('rejects a chunk signed with the wrong submit token', async () => {
		const { runId } = await seedRun(db, { seed: SEED_LONG_RUN });

		const res = await postChunk(runId, {
			submitToken: crypto.randomUUID(),
			chunkIndex: 0,
			fromTick: 0,
			toTick: CHUNK_SIZE,
			initialButtons: 0,
			inputs: framesIn(0, CHUNK_SIZE)
		});

		expect(res.status).toBe(403);
	});

	it('accepts a replayed chunk without re-simulating it', async () => {
		const { runId, submitToken } = await seedRun(db, { seed: SEED_LONG_RUN });
		const payload = {
			submitToken,
			chunkIndex: 0,
			fromTick: 0,
			toTick: CHUNK_SIZE,
			initialButtons: 0,
			inputs: framesIn(0, CHUNK_SIZE)
		};

		const first = await postChunk(runId, payload);
		expect(first.body).toMatchObject({ success: true, acceptedChunkIndex: 0 });

		const replay = await postChunk(runId, payload);
		expect(replay.status).toBe(200);
		expect(replay.body).toMatchObject({ success: true, acceptedChunkIndex: 0 });

		const { results } = await env.D1.prepare(
			'select chunk_index from run_validation_checkpoints where run_id = ?'
		)
			.bind(runId)
			.all();
		expect(results).toHaveLength(1);
	});

	it('rejects a chunk whose inputs fall outside its tick window', async () => {
		const { runId, submitToken } = await seedRun(db, { seed: SEED_LONG_RUN });

		const res = await postChunk(runId, {
			submitToken,
			chunkIndex: 0,
			fromTick: 0,
			toTick: 300,
			initialButtons: 0,
			inputs: [
				{ tick: 0, buttons: 0 },
				{ tick: 550, buttons: 1 } // past toTick
			]
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({
			success: false,
			reason: RunRejectionReason.InputAfterChunkEnd
		});
	});
});
