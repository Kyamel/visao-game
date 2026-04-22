import { describe, expect, it } from 'vitest';
import { getCurrentEngineDefinition } from '$lib/engine/registry';
import type { FairplayRunContext } from '$lib/fairplay/types';
import {
	VISAO_GAME_ID,
	createVisaoFairplayExecutable,
	inputFramesToFairplayCommands
} from './fairplay-adapter';

describe('visao fairplay adapter', () => {
	it('executes the current engine through the Fairplay executable contract', () => {
		const engine = getCurrentEngineDefinition();
		const fairplay = createVisaoFairplayExecutable(engine);
		const context: FairplayRunContext<typeof engine.defaultConfig> = {
			runId: 'run-adapter',
			gameId: VISAO_GAME_ID,
			buildId: engine.engineVersion,
			seed: '8a91d4c2',
			config: engine.defaultConfig
		};
		const inputs = [{ tick: 0, buttons: 0 }];

		const direct = engine.simulate(
			{
				runId: context.runId,
				seed: context.seed,
				engineVersion: engine.engineVersion,
				config: context.config
			},
			inputs,
			30
		);
		const adapted = fairplay.simulate({
			context,
			inputs: inputFramesToFairplayCommands(inputs),
			finalTick: 30
		});

		expect(adapted.result).toEqual(direct);
		expect(adapted.finalTick).toBe(direct.finalTick);
		expect(fairplay.gameId).toBe(VISAO_GAME_ID);
		expect(fairplay.buildId).toBe(engine.engineVersion);
	});

	it('keeps chunk checkpoints compatible with the current engine', () => {
		const engine = getCurrentEngineDefinition();
		const fairplay = createVisaoFairplayExecutable(engine);
		if (!engine.simulateChunk || !fairplay.simulateChunk) {
			throw new Error('Current engine must support chunk simulation');
		}

		const context: FairplayRunContext<typeof engine.defaultConfig> = {
			runId: 'run-adapter-chunk',
			gameId: VISAO_GAME_ID,
			buildId: engine.engineVersion,
			seed: '8a91d4c2',
			config: engine.defaultConfig
		};
		const firstInputs = [{ tick: 0, buttons: 0 }];
		const secondInputs = [{ tick: 20, buttons: 0 }];
		const engineContext = {
			runId: context.runId,
			seed: context.seed,
			engineVersion: engine.engineVersion,
			config: context.config
		};

		const firstChunk = fairplay.simulateChunk({
			context,
			checkpoint: null,
			inputs: inputFramesToFairplayCommands(firstInputs),
			toTick: 20,
			initialCommands: [{ buttons: 0 }]
		});
		const secondChunk = fairplay.simulateChunk({
			context,
			checkpoint: firstChunk.checkpoint,
			inputs: inputFramesToFairplayCommands(secondInputs),
			toTick: 40
		});
		const directFirstChunk = engine.simulateChunk(engineContext, null, firstInputs, 20, 0);
		const directSecondChunk = engine.simulateChunk(
			engineContext,
			directFirstChunk.checkpoint,
			secondInputs,
			40
		);

		expect(firstChunk).toBeDefined();
		expect(secondChunk.result).toEqual({
			finalTick: directSecondChunk.finalTick,
			score: directSecondChunk.score,
			reason: directSecondChunk.reason,
			hash: directSecondChunk.hash,
			killStats: directSecondChunk.killStats
		});
	});
});
