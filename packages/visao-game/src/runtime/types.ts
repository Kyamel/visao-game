import type { GameHostCallbacks } from '../types';

export type BaseRunnerHandle = {
	destroy: () => void;
	refresh: () => void;
};

export type GameHandle = BaseRunnerHandle & {
	restart: () => void;
	pause: () => void;
	resume: () => void;
};

export type ReplayHandle = BaseRunnerHandle & {
	seekToTick: (tick: number) => void;
	skipSeconds: (seconds: number) => void;
	pause: () => void;
	resume: () => void;
	getIsPaused: () => boolean;
	getCurrentTick: () => number;
	getFinalTick: () => number;
	getTickRate: () => number;
	onTickUpdate: (cb: (tick: number) => void) => () => void;
};

export type GameHostOptions = GameHostCallbacks & {
	apiBaseUrl?: string;
	assetBaseUrl?: string;
	offline?: boolean;
};

export type ReplayHostOptions = {
	assetBaseUrl?: string;
	onExit?: () => void;
};
