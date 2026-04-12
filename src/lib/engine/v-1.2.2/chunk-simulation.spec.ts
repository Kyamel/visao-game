import { describe, expect, it } from 'vitest';
import { InputBits, EndReason } from './types';
import { simulate, simulateChunk } from './core';
import { createEngineSession } from './session';
import { TICK_RATE } from './constants';
import type { RunContext, WorldState } from './types';

const BASE_CTX: RunContext = {
	runId: 'chunk-sim-test',
	seed: '8a91d4c2',
	engineVersion: '1.2.2',
	config: { tickRate: TICK_RATE, worldWidth: 940, worldHeight: 640, playerLives: 3 }
};

describe('simulateChunk', () => {
	it('continua corretamente a partir de checkpoint preservando o estado dos botoes', () => {
		const session = createEngineSession(BASE_CTX);
		session.setDebugInvincible(true);

		const splitTick = 600;
		const finalTick = 1_200;

		while (session.getTick() < finalTick) {
			let buttons = 0;
			if (session.getTick() >= 120 && session.getTick() < 900) {
				buttons |= InputBits.Right;
			}
			if (session.getTick() >= 900) {
				buttons |= InputBits.Up;
			}
			session.step(buttons);
		}

		const inputLog = session.getInputLog();
		const firstChunkInputs = inputLog.filter((frame) => frame.tick < splitTick);
		const secondChunkInputs = inputLog.filter((frame) => frame.tick > splitTick);
		const initialButtonsAtSplit =
			inputLog.filter((frame) => frame.tick <= splitTick).at(-1)?.buttons ?? 0;

		const fullResult = simulate(BASE_CTX, inputLog, finalTick);
		const firstChunkResult = simulateChunk(BASE_CTX, null, firstChunkInputs, splitTick, 0);
		const resumedResult = simulateChunk(
			BASE_CTX,
			firstChunkResult.checkpoint as WorldState,
			secondChunkInputs,
			finalTick,
			initialButtonsAtSplit
		);

		expect(firstChunkResult.reason).toBe(EndReason.Running);
		expect(resumedResult.finalTick).toBe(fullResult.finalTick);
		expect(resumedResult.score).toBe(fullResult.score);
		expect(resumedResult.reason).toBe(fullResult.reason);
		expect(resumedResult.hash).toBe(fullResult.hash);
		expect(resumedResult.killStats).toEqual(fullResult.killStats);
	});
});
