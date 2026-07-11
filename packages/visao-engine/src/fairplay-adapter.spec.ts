import { describe, expect, it } from 'vitest';
import { getCurrentEngineDefinition } from './registry';
import type { FairplayRunContext } from 'fairplay-core/types';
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

	it('produces a resumable checkpoint from simulate(), not a dead one', () => {
		// The bug: simulate() used to return `state: null`, so a run started with
		// it could never be resumed. It now delegates to the chunk path.
		const engine = getCurrentEngineDefinition();
		const fairplay = createVisaoFairplayExecutable(engine);
		if (!fairplay.simulateChunk) throw new Error('current engine must support chunks');

		const context: FairplayRunContext<typeof engine.defaultConfig> = {
			runId: 'run-resumable',
			gameId: VISAO_GAME_ID,
			buildId: engine.engineVersion,
			seed: '0000000c',
			config: engine.defaultConfig
		};

		// Simulate the first half, then resume from its checkpoint...
		const firstHalf = fairplay.simulate({
			context,
			inputs: inputFramesToFairplayCommands([{ tick: 0, buttons: 0 }]),
			finalTick: 300
		});
		expect(firstHalf.checkpoint.state).not.toBeNull();

		const resumed = fairplay.simulateChunk({
			context,
			checkpoint: firstHalf.checkpoint,
			inputs: [],
			toTick: 599
		});

		// ...and it must land exactly where a single run to tick 599 does.
		const monolithic = fairplay.simulate({
			context,
			inputs: inputFramesToFairplayCommands([{ tick: 0, buttons: 0 }]),
			finalTick: 599
		});

		expect(resumed.result.score).toBe(monolithic.result.score);
		expect(resumed.result.hash).toBe(monolithic.result.hash);
		expect(resumed.result.reason).toBe(monolithic.result.reason);
	});

	it('keeps simulate() identical to the direct engine call', () => {
		// Delegating to the chunk path must not change the whole-run result: a run
		// still running at finalTick is reported Finished, just like engine.simulate.
		const engine = getCurrentEngineDefinition();
		const fairplay = createVisaoFairplayExecutable(engine);
		const context: FairplayRunContext<typeof engine.defaultConfig> = {
			runId: 'run-parity',
			gameId: VISAO_GAME_ID,
			buildId: engine.engineVersion,
			seed: '8a91d4c2',
			config: engine.defaultConfig
		};
		const engineContext = {
			runId: context.runId,
			seed: context.seed,
			engineVersion: engine.engineVersion,
			config: context.config
		};

		for (const finalTick of [30, 300, 599]) {
			const adapted = fairplay.simulate({
				context,
				inputs: inputFramesToFairplayCommands([{ tick: 0, buttons: 0 }]),
				finalTick
			});
			const direct = engine.simulate(engineContext, [{ tick: 0, buttons: 0 }], finalTick);
			expect(adapted.result).toEqual(direct);
		}
	});
});
