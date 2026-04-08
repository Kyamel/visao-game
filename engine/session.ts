import type { EngineFrame, InputFrame } from './types';

export type EngineSession = {
	step: (buttons: number) => EngineFrame;
	getTick: () => number;
	isOver: () => boolean;
	snapshot: () => unknown;
	recordInput: (frame: InputFrame) => void;
	getInputLog: () => InputFrame[];
	setDebugInvincible: (enabled: boolean) => void;
	setDebugScore?: (score: number) => void;
};
