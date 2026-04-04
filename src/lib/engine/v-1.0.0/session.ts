/**
 * session.ts — API incremental da engine para uso em runtime.
 *
 * O cliente Phaser cria uma EngineSession e chama step() a cada tick (60×/s).
 * O servidor usa simulate() em core.ts para processar tudo em batch.
 *
 * Uso no cliente:
 *
 *   const session = createEngineSession({ runId, seed, engineVersion, config });
 *
 *   // no loop do Phaser (60fps, fixedStep):
 *   const frame = session.step(currentButtons);
 *   renderFrame(frame); // Phaser usa apenas este frame
 */

import { step } from './step';
import { createInitialWorld, snapshotWorld } from './world';
import { EndReason } from './types';
import type { RunContext, WorldState, EngineFrame, InputFrame } from './types';

export type EngineSession = {
	/** Avança a simulação por um tick e retorna o frame resultante */
	step: (buttons: number) => EngineFrame;

	/** Tick atual (após o último step) */
	getTick: () => number;

	/** Retorna true se a partida terminou (morte ou timeout) */
	isOver: () => boolean;

	/** Snapshot do estado atual — use para checkpoints */
	snapshot: () => WorldState;

	/** Grava um InputFrame no log local (para envio ao servidor no submit) */
	recordInput: (frame: InputFrame) => void;

	/** Retorna o log de inputs registrado até agora */
	getInputLog: () => InputFrame[];

	/** Liga/desliga invencibilidade de debug (invalida a run no cliente) */
	setDebugInvincible: (enabled: boolean) => void;
};

export function createEngineSession(ctx: RunContext): EngineSession {
	const world = createInitialWorld(ctx.seed);
	const inputLog: InputFrame[] = [];
	let lastButtons = 0;

	return {
		step(buttons: number): EngineFrame {
			// Registra mudança de input automaticamente
			if (buttons !== lastButtons) {
				inputLog.push({ tick: world.tick, buttons });
				lastButtons = buttons;
			}
			return step(world, buttons);
		},

		getTick(): number {
			return world.tick;
		},

		isOver(): boolean {
			return world.endReason !== EndReason.Running;
		},

		snapshot(): WorldState {
			return snapshotWorld(world);
		},

		recordInput(frame: InputFrame): void {
			inputLog.push(frame);
		},

		getInputLog(): InputFrame[] {
			return inputLog;
		},

		setDebugInvincible(enabled: boolean): void {
			world.debugInvincible = enabled;
		}
	};
}
