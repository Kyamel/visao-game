// Valida uma run reexecutando a engine determinística.
// Quando a engine estiver implementada, este módulo será a única fonte de
// verdade do score e do end_reason oficiais.

import { resolveEngineDefinition } from '$lib/engine/registry';
import { EndReason } from '$lib/engine/types';
import type { RunContext, InputFrame, SimulationResult, RunEndReason } from '$lib/engine/types';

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

export function validateRun(
	ctx: RunContext,
	inputs: InputFrame[],
	finalTick: number
): ValidationOutcome {
	const engine = resolveEngineDefinition(ctx.engineVersion);
	if (!engine) {
		return { valid: false, reason: 'unsupported_engine_version' };
	}

	if (inputs.length === 0 && finalTick > 0) {
		return { valid: false, reason: 'no_inputs' };
	}

	// Verifica que os ticks são monotônicos e não repetidos
	for (let i = 1; i < inputs.length; i++) {
		if (inputs[i].tick <= inputs[i - 1].tick) {
			return { valid: false, reason: 'non_monotonic_ticks' };
		}
	}

	for (const input of inputs) {
		if (input.tick > finalTick) {
			return { valid: false, reason: 'input_after_final_tick' };
		}
	}

	const result = engine.simulate(ctx, inputs, finalTick);
	return { valid: true, result };
}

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
