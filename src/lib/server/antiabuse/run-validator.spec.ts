import { describe, expect, it } from 'vitest';
import { simulate } from 'visao-engine/v-1.0.0/core';
import { createEngineSession } from 'visao-engine/v-1.0.0/session';
import { TICK_RATE, WORLD_W, WORLD_H, PLAYER_LIVES, ENGINE_VERSION } from 'visao-engine/constants';
import {
	compareClaimToSimulation,
	validateRun,
	type ClientRunClaim
} from '$lib/server/antiabuse/run-validator';
import { EndReason } from 'visao-engine/types';
import type { RunContext, RunEndReason } from 'visao-engine/types';

function createContext(): RunContext {
	return {
		runId: 'run-test',
		seed: '8a91d4c2',
		engineVersion: ENGINE_VERSION,
		config: {
			tickRate: TICK_RATE,
			worldWidth: WORLD_W,
			worldHeight: WORLD_H,
			playerLives: PLAYER_LIVES
		}
	};
}

function buildMatchingClaim(
	finalTick: number,
	score: number,
	reason: RunEndReason
): ClientRunClaim {
	return {
		finalTick,
		score,
		reason,
		durationMs: Math.floor(finalTick / TICK_RATE) * 1000
	};
}

describe('server run validation', () => {
	it('re-simulates the client input log with the same official result', () => {
		const ctx = createContext();
		const session = createEngineSession(ctx);

		for (let tick = 0; tick < 900 && !session.isOver(); tick++) {
			const buttons = tick < 180 ? 8 : tick < 360 ? 0 : tick < 540 ? 4 : 0;
			session.step(buttons);
		}

		const result = simulate(ctx, session.getInputLog(), session.getTick());
		const snapshot = session.snapshot() as { score: number };

		expect(result.finalTick).toBe(session.getTick());
		expect(result.score).toBe(Math.floor(snapshot.score));
		expect([EndReason.Death, EndReason.Timeout, EndReason.Finished]).toContain(result.reason);
	});

	it('rejects inputs that appear after the claimed final tick', () => {
		const ctx = createContext();
		const outcome = validateRun(ctx, [{ tick: 10, buttons: 8 }], 5);

		expect(outcome).toEqual({ valid: false, reason: 'input_after_final_tick' });
	});

	it('rejects runs for unsupported engine versions', () => {
		const outcome = validateRun(
			{
				...createContext(),
				engineVersion: 'engine-do-futuro'
			},
			[{ tick: 0, buttons: 8 }],
			0
		);

		expect(outcome).toEqual({ valid: false, reason: 'unsupported_engine_version' });
	});

	it('accepts a client claim only when it matches the authoritative simulation', () => {
		const result = {
			finalTick: 600,
			score: 379,
			reason: EndReason.Timeout,
			hash: 'abc12345'
		} as const;

		const claim = buildMatchingClaim(result.finalTick, result.score, result.reason);

		expect(compareClaimToSimulation(claim, result, TICK_RATE)).toEqual({ ok: true });
	});

	it('rejects non-terminal or mismatched claims from the client', () => {
		const zeroTickForgery = compareClaimToSimulation(
			{
				finalTick: 0,
				score: 100,
				durationMs: 1000,
				reason: EndReason.Finished
			},
			{
				finalTick: 0,
				score: 0,
				reason: EndReason.Finished,
				hash: 'deadbeef'
			},
			TICK_RATE
		);

		const mismatchedFinalTick = compareClaimToSimulation(
			{
				finalTick: 601,
				score: 379,
				durationMs: 10000,
				reason: EndReason.Timeout
			},
			{
				finalTick: 600,
				score: 379,
				reason: EndReason.Timeout,
				hash: '66789032'
			},
			TICK_RATE
		);

		const mismatchedReason = compareClaimToSimulation(
			{
				finalTick: 600,
				score: 379,
				durationMs: 10000,
				reason: EndReason.Death
			},
			{
				finalTick: 600,
				score: 379,
				reason: EndReason.Timeout,
				hash: '66789032'
			},
			TICK_RATE
		);

		const mismatchedScore = compareClaimToSimulation(
			{
				finalTick: 600,
				score: 9999,
				durationMs: 10000,
				reason: EndReason.Timeout
			},
			{
				finalTick: 600,
				score: 379,
				reason: EndReason.Timeout,
				hash: '66789032'
			},
			TICK_RATE
		);

		expect(zeroTickForgery).toEqual({ ok: false, reason: 'simulation_not_terminal' });
		expect(mismatchedFinalTick).toEqual({ ok: false, reason: 'final_tick_mismatch' });
		expect(mismatchedReason).toEqual({ ok: false, reason: 'reason_mismatch' });
		expect(mismatchedScore).toEqual({ ok: false, reason: 'score_mismatch' });
	});
});
