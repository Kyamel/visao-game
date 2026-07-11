import { describe, expect, it } from 'vitest';
import {
	createFairplayExecutable,
	defineFairplayLogic,
	simulateFairplayChunk,
	simulateFairplayRun,
	validateFairplayClaim
} from './runner';
import type { FairplayRunContext } from './types';

type ToyConfig = {
	tickRate: number;
	terminalX: number | null;
};

type ToyState = {
	x: number;
	noise: number;
};

type ToyCommand = {
	type: 'move';
	dx: number;
};

type ToyResult = {
	x: number;
	noise: number;
	tick: number;
};

const toyLogic = defineFairplayLogic<ToyState, ToyCommand, string, ToyResult, ToyConfig>({
	gameId: 'toy-game',
	buildId: 'test-build',
	protocolVersion: 1,
	tickRate: 10,
	defaultConfig: {
		tickRate: 10,
		terminalX: null
	},
	createInitialState() {
		return { x: 0, noise: 0 };
	},
	step({ state, commands, rng }) {
		const move = commands.find((command) => command.type === 'move');
		return {
			state: {
				x: state.x + (move?.dx ?? 0),
				noise: state.noise + rng.nextInt(0, 3)
			},
			events: move ? [`x:${state.x + move.dx}`] : []
		};
	},
	isTerminal({ state, config }) {
		return config.terminalX != null && state.x >= config.terminalX;
	},
	summarize({ state, tick }) {
		return { ...state, tick };
	},
	validateClaim({ serverResult, clientClaim }) {
		return JSON.stringify(serverResult) === JSON.stringify(clientClaim)
			? { valid: true }
			: { valid: false, reason: 'toy_claim_mismatch' };
	}
});

function context(config: ToyConfig = toyLogic.defaultConfig): FairplayRunContext<ToyConfig> {
	return {
		runId: 'run-1',
		gameId: toyLogic.gameId,
		buildId: toyLogic.buildId,
		seed: 'abc123',
		config
	};
}

describe('fairplay runner', () => {
	it('simulates a deterministic run from command-state frames', () => {
		const result = simulateFairplayRun(toyLogic, {
			context: context(),
			finalTick: 4,
			inputs: [{ tick: 1, commands: [{ type: 'move', dx: 2 }] }]
		});

		expect(result.finalTick).toBe(4);
		expect(result.result.x).toBe(6);
		expect(result.events.map((event) => event.tick)).toEqual([2, 3, 4]);
		expect(result.checkpoint.tick).toBe(4);
	});

	it('resumes chunks with active commands and rng state from the checkpoint', () => {
		const full = simulateFairplayRun(toyLogic, {
			context: context(),
			finalTick: 6,
			inputs: [{ tick: 0, commands: [{ type: 'move', dx: 1 }] }]
		});
		const firstChunk = simulateFairplayChunk(toyLogic, {
			context: context(),
			checkpoint: null,
			toTick: 3,
			inputs: [{ tick: 0, commands: [{ type: 'move', dx: 1 }] }]
		});
		const secondChunk = simulateFairplayChunk(toyLogic, {
			context: context(),
			checkpoint: firstChunk.checkpoint,
			toTick: 6,
			inputs: []
		});

		expect(secondChunk.result).toEqual(full.result);
		expect(secondChunk.checkpoint.activeCommands).toEqual([{ type: 'move', dx: 1 }]);
	});

	it('stops at the first terminal tick', () => {
		const result = simulateFairplayRun(toyLogic, {
			context: context({ tickRate: 10, terminalX: 3 }),
			finalTick: 20,
			inputs: [{ tick: 0, commands: [{ type: 'move', dx: 1 }] }]
		});

		expect(result.finalTick).toBe(3);
		expect(result.result.x).toBe(3);
	});

	it('validates claims through the executable contract', () => {
		const executable = createFairplayExecutable(toyLogic);
		const simulation = executable.simulate({
			context: context(),
			finalTick: 2,
			inputs: [{ tick: 0, commands: [{ type: 'move', dx: 1 }] }]
		});

		expect(
			validateFairplayClaim(executable, {
				context: context(),
				serverResult: simulation.result,
				clientClaim: simulation.result
			})
		).toEqual({ valid: true, result: simulation.result });
		expect(
			validateFairplayClaim(executable, {
				context: context(),
				serverResult: simulation.result,
				clientClaim: { ...simulation.result, x: 999 }
			})
		).toMatchObject({ valid: false, reason: 'toy_claim_mismatch' });
	});
});
