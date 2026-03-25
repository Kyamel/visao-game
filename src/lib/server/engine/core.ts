// Engine determinística — compartilhada entre cliente e servidor.
// Dado (seed, engineVersion, config, inputs), o resultado é sempre idêntico.
//
// TODO: implementar simulação completa do Space Invader.
//       Por enquanto retorna um stub para que o pipeline de API funcione.

import type { RunContext, InputFrame, SimulationResult } from './types';

export function simulate(
	ctx: RunContext,
	inputs: InputFrame[],
	finalTick: number
): SimulationResult {
	// stub — engine será implementada na próxima fase
	void ctx;
	void inputs;

	return {
		finalTick,
		score: 0,
		reason: 'finished',
		collectedItems: 0,
		collisions: 0,
		hash: 'stub'
	};
}
