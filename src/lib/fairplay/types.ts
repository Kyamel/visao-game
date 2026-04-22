export type FairplayProtocolVersion = 1;

export type FairplayJsonPrimitive = string | number | boolean | null;
export type FairplayJsonValue =
	| FairplayJsonPrimitive
	| FairplayJsonValue[]
	| { [key: string]: FairplayJsonValue | undefined };

export type FairplayRngState = {
	algorithm: 'mulberry32';
	state: number;
};

export type FairplayDeterministicRng = {
	readonly seed: string;
	nextFloat: () => number;
	nextInt: (min: number, max: number) => number;
	chance: (probability: number) => boolean;
	snapshot: () => FairplayRngState;
};

export type FairplayRunContext<TConfig = unknown> = {
	runId: string;
	gameId: string;
	buildId: string;
	seed: string;
	config: TConfig;
};

/**
 * Commands are the effective command state for a tick.
 *
 * A frame replaces the active commands until the next frame. This keeps input
 * logs compact for held buttons while still allowing multiple commands at the
 * same tick through the `commands` array.
 */
export type FairplayCommandFrame<TCommand = unknown> = {
	tick: number;
	commands: readonly TCommand[];
};

export type FairplayTickEvents<TEvent = unknown> = {
	tick: number;
	events: readonly TEvent[];
};

export type FairplayValidationDecision =
	| { valid: true }
	| { valid: false; reason: string; details?: FairplayJsonValue };

export type FairplayLogicDefinition<
	TState = unknown,
	TCommand = unknown,
	TEvent = unknown,
	TResult = unknown,
	TConfig = unknown,
	TCheckpoint = TState,
	TClaim = unknown
> = {
	gameId: string;
	buildId: string;
	protocolVersion: FairplayProtocolVersion;
	tickRate: number;
	defaultConfig: TConfig;

	createInitialState: (input: { context: FairplayRunContext<TConfig> }) => TState;
	step: (input: {
		state: TState;
		commands: readonly TCommand[];
		tick: number;
		dt: number;
		rng: FairplayDeterministicRng;
		config: TConfig;
		context: FairplayRunContext<TConfig>;
	}) => {
		state: TState;
		events?: readonly TEvent[];
	};

	isTerminal?: (input: {
		state: TState;
		tick: number;
		config: TConfig;
		context: FairplayRunContext<TConfig>;
	}) => boolean;

	summarize: (input: {
		state: TState;
		tick: number;
		config: TConfig;
		context: FairplayRunContext<TConfig>;
	}) => TResult;

	validateClaim?: (input: {
		serverResult: TResult;
		clientClaim: TClaim;
		context: FairplayRunContext<TConfig>;
	}) => FairplayValidationDecision;

	createCheckpoint?: (state: TState) => TCheckpoint;
	restoreCheckpoint?: (checkpoint: TCheckpoint) => TState;
};

export type FairplaySimulationCheckpoint<TCheckpoint = unknown, TCommand = unknown> = {
	protocolVersion: FairplayProtocolVersion;
	tick: number;
	rng: FairplayRngState;
	state: TCheckpoint;
	activeCommands: readonly TCommand[];
};

export type FairplayRunSimulationInput<TCommand = unknown, TConfig = unknown> = {
	context: FairplayRunContext<TConfig>;
	inputs: readonly FairplayCommandFrame<TCommand>[];
	finalTick: number;
};

export type FairplayChunkSimulationInput<
	TCommand = unknown,
	TConfig = unknown,
	TCheckpoint = unknown
> = {
	context: FairplayRunContext<TConfig>;
	checkpoint: FairplaySimulationCheckpoint<TCheckpoint, TCommand> | null;
	inputs: readonly FairplayCommandFrame<TCommand>[];
	toTick: number;
	initialCommands?: readonly TCommand[];
};

export type FairplaySimulationResult<
	TResult = unknown,
	TCheckpoint = unknown,
	TCommand = unknown
> = {
	finalTick: number;
	result: TResult;
	events: readonly FairplayTickEvents[];
	checkpoint: FairplaySimulationCheckpoint<TCheckpoint, TCommand>;
};

export type FairplayClaimValidationResult<TResult = unknown> =
	| { valid: true; result: TResult }
	| { valid: false; reason: string; result?: TResult; details?: FairplayJsonValue };

export type FairplayExecutableDefinition<
	TCommand = unknown,
	TResult = unknown,
	TClaim = unknown,
	TConfig = unknown,
	TCheckpoint = unknown
> = {
	gameId: string;
	buildId: string;
	protocolVersion: FairplayProtocolVersion;
	tickRate: number;
	defaultConfig: TConfig;
	simulate: (
		input: FairplayRunSimulationInput<TCommand, TConfig>
	) => FairplaySimulationResult<TResult, TCheckpoint, TCommand>;
	simulateChunk?: (
		input: FairplayChunkSimulationInput<TCommand, TConfig, TCheckpoint>
	) => FairplaySimulationResult<TResult, TCheckpoint, TCommand>;
	validateClaim?: (input: {
		serverResult: TResult;
		clientClaim: TClaim;
		context: FairplayRunContext<TConfig>;
	}) => FairplayValidationDecision;
};
