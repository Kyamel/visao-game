/**
 * core.ts — simulação em batch para uso no servidor.
 *
 * simulate() recebe seed + inputs e reexecuta a partida inteira,
 * retornando o SimulationResult autoritativo.
 *
 * Nunca deve ser importado no bundle do cliente.
 * Use session.ts para uso incremental no Phaser.
 */

import { stepWorld } from './step';
import { createInitialWorld, restoreWorld, snapshotWorld } from './world';
import { EndReason } from './types';
import type {
	ChunkSimulationResult,
	RunContext,
	InputFrame,
	SimulationResult,
	WorldState
} from './types';

/**
 * Simula a partida completa de forma determinística.
 *
 * @param ctx       - seed, engineVersion e config da run
 * @param inputs    - log de inputs (apenas frames com mudança, ordenados por tick)
 * @param finalTick - tick em que o cliente reportou o fim da partida
 */
export function simulateChunk(
	ctx: RunContext,
	checkpoint: WorldState | null,
	inputs: InputFrame[],
	toTick: number,
	initialButtons = 0
): ChunkSimulationResult {
	const world = checkpoint ? restoreWorld(checkpoint) : createInitialWorld(ctx.seed);
	let buttons = initialButtons;
	let inputIdx = 0;

	if (toTick < world.tick) {
		return {
			finalTick: world.tick,
			score: Math.floor(world.score),
			reason: EndReason.Invalid,
			hash: computeStateHash(world),
			checkpoint: snapshotWorld(world),
			killStats: {
				playerKills: { ...world.playerKills },
				kamikazeBossKills: world.kamikazeBossKills
			}
		};
	}

	while (world.endReason === EndReason.Running && world.tick < toTick) {
		// Aplica mudanças de input para o tick atual
		while (inputIdx < inputs.length && inputs[inputIdx].tick <= world.tick) {
			buttons = inputs[inputIdx].buttons;
			inputIdx++;
		}

		stepWorld(world, buttons);
	}

	return {
		finalTick: world.tick,
		score: Math.floor(world.score),
		reason: world.endReason,
		hash: computeStateHash(world),
		checkpoint: snapshotWorld(world),
		killStats: {
			playerKills: { ...world.playerKills },
			kamikazeBossKills: world.kamikazeBossKills
		}
	};
}

export function simulate(
	ctx: RunContext,
	inputs: InputFrame[],
	finalTick: number
): SimulationResult {
	const result = simulateChunk(ctx, null, inputs, finalTick, 0);
	return {
		finalTick: result.finalTick,
		score: result.score,
		reason: result.reason === EndReason.Running ? EndReason.Finished : result.reason,
		hash: result.hash,
		killStats: result.killStats
	};
}

/**
 * Hash determinístico do estado final — fingerprint para anti-cheat.
 * Dois inputs idênticos devem produzir o mesmo hash.
 */
function computeStateHash(world: WorldState): string {
	const payload = [
		world.tick,
		Math.floor(world.score),
		world.player.lives,
		Math.round(world.player.x * 100),
		Math.round(world.player.y * 100),
		world.enemies.length,
		world.endReason
	].join('|');

	// djb2 — suficiente para detecção básica de divergência
	let h = 5381;
	for (let i = 0; i < payload.length; i++) {
		h = ((h << 5) + h + payload.charCodeAt(i)) | 0;
	}

	return (h >>> 0).toString(16).padStart(8, '0');
}
