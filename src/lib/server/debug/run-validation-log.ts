import { dev } from '$app/environment';
import type { InputFrame, SimulationResult } from '$lib/engine/v-1.0.0/types';
import type { ClientRunClaim } from '$lib/server/antiabuse/run-validator';

type ValidationLogEvent =
	| 'run_submit_received'
	| 'run_submit_rejected'
	| 'run_submit_validated';

type ValidationLogPayload = {
	runId: string;
	event: ValidationLogEvent;
	engineVersion?: string;
	claim?: ClientRunClaim;
	inputs?: {
		count: number;
		firstTick: number | null;
		lastTick: number | null;
	};
	simulation?: SimulationResult;
	validationMs?: number;
	totalMs?: number;
	reason?: string;
	player?: {
		playerId?: string | null;
		name?: string;
		course?: string;
		emailPresent?: boolean;
	};
};

export function logRunValidation(payload: ValidationLogPayload): void {
	if (!dev) return;

	console.info(
		JSON.stringify({
			ts: new Date().toISOString(),
			scope: 'run_validation',
			...payload
		})
	);
}

export function summarizeInputs(inputs: InputFrame[]) {
	return {
		count: inputs.length,
		firstTick: inputs[0]?.tick ?? null,
		lastTick: inputs[inputs.length - 1]?.tick ?? null
	};
}
