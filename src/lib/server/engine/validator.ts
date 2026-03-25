// Valida uma run reexecutando a engine determinística.
// Quando a engine estiver implementada, este módulo será a única fonte de
// verdade do score e do end_reason oficiais.

import { simulate } from '$lib/engine/core';
import type { RunContext, InputFrame, SimulationResult } from '$lib/engine/types';

export type ValidationOutcome =
	| { valid: true; result: SimulationResult }
	| { valid: false; reason: string };

export function validateRun(
	ctx: RunContext,
	inputs: InputFrame[],
	finalTick: number
): ValidationOutcome {
	if (inputs.length === 0 && finalTick > 0) {
		return { valid: false, reason: 'no_inputs' };
	}

	// Verifica que os ticks são monotônicos e não repetidos
	for (let i = 1; i < inputs.length; i++) {
		if (inputs[i].tick <= inputs[i - 1].tick) {
			return { valid: false, reason: 'non_monotonic_ticks' };
		}
	}

	const result = simulate(ctx, inputs, finalTick);
	return { valid: true, result };
}
