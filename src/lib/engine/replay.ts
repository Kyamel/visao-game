/**
 * replay.ts — Sessão de replay determinístico.
 *
 * Recebe seed + inputs gravados e avança a simulação automaticamente,
 * sem leitura de teclado. Usado pelo ReplayScene do Phaser.
 */

import { step } from './step';
import { createInitialWorld } from './world';
import { EndReason } from './types';
import type { RunContext, InputFrame, EngineFrame } from './types';

export type ReplaySession = {
	/** Avança um tick alimentando os inputs gravados. */
	step: () => EngineFrame;
	/** Tick atual (após o último step). */
	getTick: () => number;
	/** True quando endReason !== EndReason.Running ou tick >= finalTick. */
	isOver: () => boolean;
};

export function createReplaySession(
	ctx: RunContext,
	inputs: InputFrame[],
	finalTick: number
): ReplaySession {
	const world = createInitialWorld(ctx.seed);
	let inputIdx = 0;
	let buttons = 0;

	return {
		step(): EngineFrame {
			while (inputIdx < inputs.length && inputs[inputIdx].tick <= world.tick) {
				buttons = inputs[inputIdx].buttons;
				inputIdx++;
			}
			return step(world, buttons);
		},

		getTick(): number {
			return world.tick;
		},

		isOver(): boolean {
			return world.endReason !== EndReason.Running || world.tick >= finalTick;
		}
	};
}
