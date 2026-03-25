export const ENGINE_VERSION = '1.0.0';
export const TICK_RATE = 60;

export type EngineConfig = {
	tickRate: number;
	worldWidth: number;
	worldHeight: number;
	playerLives: number;
};

export type RunContext = {
	runId: string;
	seed: string;
	engineVersion: string;
	config: EngineConfig;
};

export type InputFrame = {
	tick: number;
	buttons: number; // bitmask de InputBits
};

export const enum InputBits {
	Up = 1 << 0,
	Down = 1 << 1,
	Left = 1 << 2,
	Right = 1 << 3,
	Action = 1 << 4
}

export type SimulationResult = {
	finalTick: number;
	score: number;
	reason: 'death' | 'finished' | 'timeout' | 'invalid';
	collectedItems: number;
	collisions: number;
	hash: string; // checksum do estado final — usado para auditoria
};
