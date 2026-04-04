/**
 * run-validator.ts — authoritative run validation via deterministic re-simulation.
 *
 * Re-executes the full game from the client's input log and compares the
 * result against what the client claimed. This module is the single source
 * of truth for the official score and end_reason.
 */

import { resolveEngineDefinition } from '$lib/engine/registry';
import { EndReason } from '$lib/engine/v-1.0.0/types';
import type { RunContext, InputFrame, SimulationResult, RunEndReason } from '$lib/engine/v-1.0.0/types';

export type ValidationOutcome =
	| { valid: true; result: SimulationResult }
	| { valid: false; reason: string };

export type ClientRunClaim = {
	finalTick: number;
	score: number;
	durationMs: number;
	reason: RunEndReason;
};

export type ClaimMatchOutcome = { ok: true } | { ok: false; reason: string };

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
	const engine = resolveEngineDefinition(ctx.engineVersion);
	if (!engine) {
		return { valid: false, reason: 'unsupported_engine_version' };
	}
	
	if (finalTick < 0) {
		return { valid: false, reason: 'invalid_final_tick' };
	}
	
	if (inputs.length === 0) {
		return { valid: false, reason: 'no_inputs' };
	}
	
	let prevTick = -1;
	
	for (let i = 0; i < inputs.length; i++) {
		const tick = inputs[i].tick;
		
		// monotonicidade (estritamente crescente)
		if (tick <= prevTick) {
			return { valid: false, reason: 'non_monotonic_ticks' };
		}
		
		// input fora do tempo da run
		if (tick > finalTick) {
			return { valid: false, reason: 'input_after_final_tick' };
		}
		
		// sanity check (evita lixo tipo -999)
		if (tick < 0) {
			return { valid: false, reason: 'negative_tick' };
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
		return { ok: false, reason: 'simulation_not_terminal' };
	}

	if (claim.finalTick !== result.finalTick) {
		return { ok: false, reason: 'final_tick_mismatch' };
	}

	if (claim.score !== result.score) {
		return { ok: false, reason: 'score_mismatch' };
	}

	if (claim.reason !== result.reason) {
		return { ok: false, reason: 'reason_mismatch' };
	}

	const expectedDurationMs = Math.floor(result.finalTick / tickRate) * 1000;
	if (claim.durationMs !== expectedDurationMs) {
		return { ok: false, reason: 'duration_mismatch' };
	}

	return { ok: true };
}
