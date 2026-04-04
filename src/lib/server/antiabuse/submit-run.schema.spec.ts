import { describe, expect, it } from 'vitest';
import { MAX_TICKS } from '$lib/engine/v-1.0.0/constants';
import { EndReason } from '$lib/engine/v-1.0.0/types';
import { submitRunSchema } from './submit-run.schema';

function createPayload() {
	return {
		runId: crypto.randomUUID(),
		submitToken: crypto.randomUUID(),
		finalTick: 3,
		inputs: [
			{ tick: 0, buttons: 0 },
			{ tick: 1, buttons: 8 }
		],
		anonymousProfile: {
			name: 'Lucas',
			course: 'sistemas-informacao'
		},
		clientSummary: {
			score: 120,
			durationMs: 0,
			reason: EndReason.Timeout
		}
	};
}

describe('submitRunSchema', () => {
	it('accepts bounded payloads without playerId in the body', () => {
		expect(submitRunSchema.parse(createPayload())).toBeTruthy();
	});

	it('rejects payloads with more inputs than MAX_TICKS', () => {
		const payload = createPayload();
		payload.inputs = Array.from({ length: MAX_TICKS + 1 }, (_, tick) => ({ tick, buttons: 0 }));

		expect(() => submitRunSchema.parse(payload)).toThrow();
	});

	it('rejects final ticks above MAX_TICKS', () => {
		const payload = createPayload();
		payload.finalTick = MAX_TICKS + 1;

		expect(() => submitRunSchema.parse(payload)).toThrow();
	});
});
