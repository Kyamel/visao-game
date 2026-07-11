import { createDeterministicRng, restoreDeterministicRng } from './rng';
import type {
	FairplayClaimValidationResult,
	FairplayCommandFrame,
	FairplayExecutableDefinition,
	FairplayLogicDefinition,
	FairplayRunContext,
	FairplaySimulationCheckpoint,
	FairplaySimulationResult,
	FairplayTickEvents,
	FairplayValidationDecision
} from './types';

export function defineFairplayLogic<
	TState,
	TCommand,
	TEvent,
	TResult,
	TConfig,
	TCheckpoint = TState,
	TClaim = unknown
>(
	definition: FairplayLogicDefinition<
		TState,
		TCommand,
		TEvent,
		TResult,
		TConfig,
		TCheckpoint,
		TClaim
	>
): FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim> {
	if (definition.protocolVersion !== 1) {
		throw new Error(`Unsupported Fairplay protocol version: ${definition.protocolVersion}`);
	}

	if (!Number.isInteger(definition.tickRate) || definition.tickRate <= 0) {
		throw new Error(`Invalid Fairplay tickRate: ${definition.tickRate}`);
	}

	return definition;
}

export function createFairplayExecutable<
	TState,
	TCommand,
	TEvent,
	TResult,
	TConfig,
	TCheckpoint = TState,
	TClaim = unknown
>(
	logic: FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>
): FairplayExecutableDefinition<TCommand, TResult, TClaim, TConfig, TCheckpoint> {
	return {
		gameId: logic.gameId,
		buildId: logic.buildId,
		protocolVersion: logic.protocolVersion,
		tickRate: logic.tickRate,
		defaultConfig: logic.defaultConfig,
		simulate(input) {
			return simulateFairplayRun(logic, input);
		},
		simulateChunk(input) {
			return simulateFairplayChunk(logic, input);
		},
		validateClaim: logic.validateClaim
	};
}

export function simulateFairplayRun<
	TState,
	TCommand,
	TEvent,
	TResult,
	TConfig,
	TCheckpoint = TState,
	TClaim = unknown
>(
	logic: FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>,
	input: {
		context: FairplayRunContext<TConfig>;
		inputs: readonly FairplayCommandFrame<TCommand>[];
		finalTick: number;
	}
): FairplaySimulationResult<TResult, TCheckpoint, TCommand> {
	const state = logic.createInitialState({ context: input.context });

	return runSimulation(logic, {
		context: input.context,
		state,
		rng: createDeterministicRng(input.context.seed),
		fromTick: 0,
		toTick: input.finalTick,
		inputs: input.inputs,
		initialCommands: []
	});
}

export function simulateFairplayChunk<
	TState,
	TCommand,
	TEvent,
	TResult,
	TConfig,
	TCheckpoint = TState,
	TClaim = unknown
>(
	logic: FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>,
	input: {
		context: FairplayRunContext<TConfig>;
		checkpoint: FairplaySimulationCheckpoint<TCheckpoint, TCommand> | null;
		inputs: readonly FairplayCommandFrame<TCommand>[];
		toTick: number;
		initialCommands?: readonly TCommand[];
	}
): FairplaySimulationResult<TResult, TCheckpoint, TCommand> {
	const checkpoint = input.checkpoint;
	const state = checkpoint
		? restoreLogicCheckpoint(logic, checkpoint.state)
		: logic.createInitialState({ context: input.context });

	return runSimulation(logic, {
		context: input.context,
		state,
		rng: checkpoint
			? restoreDeterministicRng(input.context.seed, checkpoint.rng)
			: createDeterministicRng(input.context.seed),
		fromTick: checkpoint?.tick ?? 0,
		toTick: input.toTick,
		inputs: input.inputs,
		initialCommands: input.initialCommands ?? checkpoint?.activeCommands ?? []
	});
}

export function validateFairplayClaim<TResult, TClaim, TConfig>(
	executable: Pick<
		FairplayExecutableDefinition<unknown, TResult, TClaim, TConfig>,
		'validateClaim'
	>,
	input: {
		serverResult: TResult;
		clientClaim: TClaim;
		context: FairplayRunContext<TConfig>;
	}
): FairplayClaimValidationResult<TResult> {
	const decision: FairplayValidationDecision = executable.validateClaim
		? executable.validateClaim(input)
		: defaultClaimValidation(input.serverResult, input.clientClaim);

	if (decision.valid) {
		return { valid: true, result: input.serverResult };
	}

	return {
		valid: false,
		reason: decision.reason,
		details: decision.details,
		result: input.serverResult
	};
}

function runSimulation<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>(
	logic: FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>,
	input: {
		context: FairplayRunContext<TConfig>;
		state: TState;
		rng: ReturnType<typeof createDeterministicRng>;
		fromTick: number;
		toTick: number;
		inputs: readonly FairplayCommandFrame<TCommand>[];
		initialCommands: readonly TCommand[];
	}
): FairplaySimulationResult<TResult, TCheckpoint, TCommand> {
	assertTickRange(input.fromTick, input.toTick);
	assertCommandFrames(input.inputs, input.fromTick, input.toTick);

	let state = input.state;
	let tick = input.fromTick;
	let inputIndex = 0;
	let activeCommands = [...input.initialCommands];
	const events: FairplayTickEvents<TEvent>[] = [];
	const dt = 1 / logic.tickRate;

	while (tick < input.toTick) {
		while (inputIndex < input.inputs.length && input.inputs[inputIndex].tick <= tick) {
			activeCommands = [...input.inputs[inputIndex].commands];
			inputIndex++;
		}

		const stepResult = logic.step({
			state,
			commands: activeCommands,
			tick,
			dt,
			rng: input.rng,
			config: input.context.config,
			context: input.context
		});

		state = stepResult.state;
		const nextTick = tick + 1;

		if (stepResult.events?.length) {
			events.push({ tick: nextTick, events: stepResult.events });
		}

		tick = nextTick;

		if (
			logic.isTerminal?.({
				state,
				tick,
				config: input.context.config,
				context: input.context
			})
		) {
			break;
		}
	}

	return {
		finalTick: tick,
		result: logic.summarize({
			state,
			tick,
			config: input.context.config,
			context: input.context
		}),
		events,
		checkpoint: {
			protocolVersion: 1,
			tick,
			rng: input.rng.snapshot(),
			state: createLogicCheckpoint(logic, state),
			activeCommands
		}
	};
}

function assertTickRange(fromTick: number, toTick: number): void {
	if (!Number.isInteger(fromTick) || fromTick < 0) {
		throw new Error(`Invalid Fairplay fromTick: ${fromTick}`);
	}

	if (!Number.isInteger(toTick) || toTick < fromTick) {
		throw new Error(`Invalid Fairplay toTick: ${toTick}`);
	}
}

function assertCommandFrames<TCommand>(
	inputs: readonly FairplayCommandFrame<TCommand>[],
	fromTick: number,
	toTick: number
): void {
	let previousTick = fromTick - 1;

	for (const frame of inputs) {
		if (!Number.isInteger(frame.tick) || frame.tick < fromTick || frame.tick > toTick) {
			throw new Error(`Invalid Fairplay command tick: ${frame.tick}`);
		}

		if (frame.tick <= previousTick) {
			throw new Error(`Fairplay command ticks must be strictly increasing: ${frame.tick}`);
		}

		previousTick = frame.tick;
	}
}

function createLogicCheckpoint<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>(
	logic: FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>,
	state: TState
): TCheckpoint {
	if (logic.createCheckpoint) {
		return logic.createCheckpoint(state);
	}

	return structuredClone(state) as unknown as TCheckpoint;
}

function restoreLogicCheckpoint<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>(
	logic: FairplayLogicDefinition<TState, TCommand, TEvent, TResult, TConfig, TCheckpoint, TClaim>,
	checkpoint: TCheckpoint
): TState {
	if (logic.restoreCheckpoint) {
		return logic.restoreCheckpoint(checkpoint);
	}

	return structuredClone(checkpoint) as unknown as TState;
}

function defaultClaimValidation<TResult, TClaim>(
	serverResult: TResult,
	clientClaim: TClaim
): FairplayValidationDecision {
	return JSON.stringify(serverResult) === JSON.stringify(clientClaim)
		? { valid: true }
		: { valid: false, reason: 'claim_mismatch' };
}
