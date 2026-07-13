import type { GameHostCallbacks } from '../types';
import type { RunApiClient } from '../api/runClient';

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
	runClient?: RunApiClient;
};

export type ReplayHostOptions = {
	assetBaseUrl?: string;
	onExit?: () => void;
};
