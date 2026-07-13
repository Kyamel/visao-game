import { beforeEach, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:test';
import { RunRejectionReason } from '$lib/types';
import type { Db } from '$lib/server/db/client';
import { callApi } from '$lib/server/testing/call-api';
import {
	ANONYMOUS_PROFILE,
	SEED_LONG_RUN,
	SEED_SHORT_RUN,
	claimFrom,
	playToDeath,
	seedRun,
	testDb
} from '$lib/server/testing/run-fixtures';
import { POST as submitRun } from './submit/+server';

const IDLE_INPUTS = [{ tick: 0, buttons: 0 }];

type SubmitBody =
	| { success: false; validated: false; reason: string }
	| {
			success: true;
			validated: boolean;
			result: { runId: string; score: number; validationStatus: string };
	  };

async function submit(body: unknown) {
	return callApi<SubmitBody>(submitRun, { method: 'POST', path: '/api/run/submit', body });
}

async function readRun(runId: string) {
	return env.D1.prepare(
		'select status, official_score, validation_error, final_tick from runs where id = ?'
	)
		.bind(runId)
		.first<{
			status: string;
			official_score: number | null;
			validation_error: string | null;
			final_tick: number | null;
		}>();
}

describe('POST /api/run/submit', () => {
	let db: Db;

	beforeEach(async () => {
		db = await testDb();
	});

	it('persists the re-simulated score, not the score the client claimed', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);

		const res = await submit({
			runId,
			submitToken,
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: claimFrom(authoritative)
		});

		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({ success: true, validated: true });

		const row = await readRun(runId);
		expect(row?.status).toBe('validated');
		expect(row?.official_score).toBe(authoritative.score);
		expect(row?.final_tick).toBe(authoritative.finalTick);
	});

	it('rejects a submit token that does not match the run', async () => {
		const { runId, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);

		const res = await submit({
			runId,
			submitToken: crypto.randomUUID(),
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: claimFrom(authoritative)
		});

		expect(res.status).toBe(403);

		const row = await readRun(runId);
		expect(row?.status).toBe('started');
		expect(row?.official_score).toBeNull();
	});

	it('rejects an inflated score and records why', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);

		const res = await submit({
			runId,
			submitToken,
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: { ...claimFrom(authoritative), score: authoritative.score + 100_000 }
		});

		expect(res.body).toMatchObject({
			success: false,
			validated: false,
			reason: RunRejectionReason.ScoreMismatch
		});

		const row = await readRun(runId);
		expect(row?.status).toBe('rejected');
		expect(row?.validation_error).toBe(RunRejectionReason.ScoreMismatch);
	});

	it('rejects a finalTick that overshoots the simulated death', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);
		const claim = claimFrom(authoritative);

		const res = await submit({
			runId,
			submitToken,
			finalTick: authoritative.finalTick + 1,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: { ...claim, durationMs: claim.durationMs }
		});

		expect(res.body).toMatchObject({
			success: false,
			reason: RunRejectionReason.FinalTickMismatch
		});
	});

	it('rejects a run that had not ended by finalTick', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);
		const shortTick = authoritative.finalTick - 100;

		const res = await submit({
			runId,
			submitToken,
			finalTick: shortTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: { score: 0, durationMs: 0, reason: 'death' as const }
		});

		expect(res.body).toMatchObject({
			success: false,
			reason: RunRejectionReason.SimulationNotTerminal
		});
	});

	it('rejects a durationMs that disagrees with finalTick', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);

		const res = await submit({
			runId,
			submitToken,
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: { ...claimFrom(authoritative), durationMs: 1_000 }
		});

		expect(res.body).toMatchObject({
			success: false,
			reason: RunRejectionReason.DurationMismatch
		});
	});

	it('rejects an empty input log', async () => {
		const { runId, submitToken } = await seedRun(db, { seed: SEED_SHORT_RUN });

		const res = await submit({
			runId,
			submitToken,
			finalTick: 0,
			inputs: [],
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: { score: 0, durationMs: 0, reason: 'death' as const }
		});

		expect(res.body).toMatchObject({ success: false, reason: RunRejectionReason.NoInputs });
	});

	it('requires a display name for anonymous runs', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);

		const res = await submit({
			runId,
			submitToken,
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: null,
			clientSummary: claimFrom(authoritative)
		});

		expect(res.status).toBe(400);
	});

	it('is idempotent: resubmitting a validated run returns the stored score', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_SHORT_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);
		const payload = {
			runId,
			submitToken,
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: claimFrom(authoritative)
		};

		const first = await submit(payload);
		expect(first.body).toMatchObject({ success: true, validated: true });

		// A replayed submit must not re-validate, re-score, or duplicate the run.
		const second = await submit({
			...payload,
			clientSummary: { ...claimFrom(authoritative), score: 999_999 }
		});
		expect(second.body).toMatchObject({ success: true, validated: true });
		expect(second.body).toMatchObject({ result: { score: authoritative.score } });

		const { results } = await env.D1.prepare('select id from runs where id = ?').bind(runId).all();
		expect(results).toHaveLength(1);

		const row = await readRun(runId);
		expect(row?.official_score).toBe(authoritative.score);
	});

	it('queues a run whose tail exceeds the synchronous tick budget', async () => {
		const { runId, submitToken, ctx } = await seedRun(db, { seed: SEED_LONG_RUN });
		const authoritative = playToDeath(ctx, IDLE_INPUTS);
		expect(authoritative.finalTick).toBeGreaterThan(900);

		const res = await submit({
			runId,
			submitToken,
			finalTick: authoritative.finalTick,
			inputs: IDLE_INPUTS,
			anonymousProfile: ANONYMOUS_PROFILE,
			clientSummary: claimFrom(authoritative)
		});

		expect(res.body).toMatchObject({ success: true, validated: false });
		expect(res.body).toMatchObject({ result: { validationStatus: 'queued' } });

		// The route schedules background validation via platform.ctx.waitUntil.
		await res.settle();

		const row = await readRun(runId);
		expect(row?.status).toBe('validated');
		expect(row?.official_score).toBe(authoritative.score);
	});
});
