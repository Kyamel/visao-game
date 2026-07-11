/**
 * run-validator.ts — authoritative run validation via deterministic re-simulation.
 *
 * Re-executes the full game from the client's input log and compares the
 * result against what the client claimed. This module is the single source
 * of truth for the official score and end_reason.
 */

import { resolveEngineDefinition } from 'visao-engine/registry';
import { fairplayBackedEngine } from '$lib/server/engine/fairplay-backed-engine';
import { EndReason } from 'visao-engine/types';
import type { RunContext, InputFrame, SimulationResult, RunEndReason } from 'visao-engine/types';
import { RunRejectionReason } from '$lib/types';

export type ValidationOutcome =
	{ valid: true; result: SimulationResult } | { valid: false; reason: RunRejectionReason };

export type ClientRunClaim = {
	finalTick: number;
	score: number;
	durationMs: number;
	reason: RunEndReason;
};

export type ClaimMatchOutcome = { ok: true } | { ok: false; reason: RunRejectionReason };

/**
 * Re-simulates a run using the engine registered for `ctx.engineVersion`
 * and returns whether the replay is internally consistent.
 *
 * @param ctx        - run context (seed, engineVersion, config).
 * @param inputs     - ordered input log recorded by the client.
 * @param finalTick  - tick at which the client reported the run ended.
 */
export function validateRun(
	ctx: RunContext,
	inputs: InputFrame[],
	finalTick: number
): ValidationOutcome {
	const resolved = resolveEngineDefinition(ctx.engineVersion);
	if (!resolved) {
		return { valid: false, reason: RunRejectionReason.UnsupportedEngineVersion };
	}
	const engine = fairplayBackedEngine(resolved);

	if (finalTick < 0) {
		return { valid: false, reason: RunRejectionReason.InvalidFinalTick };
	}

	if (inputs.length === 0) {
		return { valid: false, reason: RunRejectionReason.NoInputs };
	}

	let prevTick = -1;

	for (let i = 0; i < inputs.length; i++) {
		const tick = inputs[i].tick;

		// monotonicidade (estritamente crescente)
		if (tick <= prevTick) {
			return { valid: false, reason: RunRejectionReason.NonMonotonicTicks };
		}

		// input fora do tempo da run
		if (tick > finalTick) {
			return { valid: false, reason: RunRejectionReason.InputAfterFinalTick };
		}

		// sanity check (evita lixo tipo -999)
		if (tick < 0) {
			return { valid: false, reason: RunRejectionReason.NegativeTick };
		}

		prevTick = tick;
	}

	const result = engine.simulate(ctx, inputs, finalTick);
	return { valid: true, result };
}

/**
 * Checks that the client's self-reported summary matches the authoritative
 * simulation result field-by-field.
 *
 * @param claim     - values the client submitted (score, tick, reason, duration).
 * @param result    - authoritative values produced by {@link validateRun}.
 * @param tickRate  - ticks per second, used to verify `durationMs`.
 */
export function compareClaimToSimulation(
	claim: ClientRunClaim,
	result: SimulationResult,
	tickRate: number
): ClaimMatchOutcome {
	if (result.reason === EndReason.Finished || result.reason === EndReason.Invalid) {
		return { ok: false, reason: RunRejectionReason.SimulationNotTerminal };
	}

	if (claim.finalTick !== result.finalTick) {
		return { ok: false, reason: RunRejectionReason.FinalTickMismatch };
	}

	if (claim.score !== result.score) {
		return { ok: false, reason: RunRejectionReason.ScoreMismatch };
	}

	if (claim.reason !== result.reason) {
		return { ok: false, reason: RunRejectionReason.ReasonMismatch };
	}

	const expectedDurationMs = Math.floor(result.finalTick / tickRate) * 1000;
	if (claim.durationMs !== expectedDurationMs) {
		return { ok: false, reason: RunRejectionReason.DurationMismatch };
	}

	return { ok: true };
}
