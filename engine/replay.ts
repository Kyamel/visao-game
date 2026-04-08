import type { EngineFrame } from './types';

export type ReplaySession = {
	step: () => EngineFrame;
	getTick: () => number;
	isOver: () => boolean;
};
