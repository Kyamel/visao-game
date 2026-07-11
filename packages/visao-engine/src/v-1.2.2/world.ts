import {
	PLAYER_START_X,
	PLAYER_START_Y,
	PLAYER_LIVES,
	bossScoreForAppearance,
	TICK_RATE,
	WORLD_W,
	WORLD_H
} from './constants';
import { createRng, cloneRng } from './rng';
import { EndReason } from './types';
import type { WorldState, PlayerState } from './types';

function initialPlayer(): PlayerState {
	return {
		x: PLAYER_START_X,
		y: PLAYER_START_Y,
		lives: PLAYER_LIVES,
		invincibleUntilTick: 0,
		shieldUntilTick: 0,
		tripleShotUntilTick: 0,
		fiveShotUntilTick: 0,
		tripleScoreUntilTick: 0,
		spinShotUntilTick: 0,
		spinAngle: -Math.PI / 2,
		lastShotTick: 0
	};
}

/** Cria o WorldState inicial a partir de um seed hex (ex: "8a91d4c2") */
export function createInitialWorld(seed: string): WorldState {
	// Primeiro spawn após ~1s de grace period
	const firstSpawnTick = TICK_RATE;

	return {
		tick: 0,
		rng: createRng(seed),
		nextId: 1,
		bossCount: 0,
		nextKamikazeTick: TICK_RATE * 4,
		nextRailgunTick: TICK_RATE * 6,
		debugInvincible: false,
		kamikazeStartTick: null,
		railgunStartTick: null,

		player: initialPlayer(),
		enemies: [],
		playerBullets: [],
		enemyBullets: [],
		powerUps: [],
		kamikazeWarning: null,
		railguns: [],

		backgroundTheme: 'normal',
		blackHolePhase: 'idle',
		blackHoleTicks: 0,

		score: 0,
		nextBossScore: bossScoreForAppearance(0),

		nextSpawnTick: firstSpawnTick,

		ghostKillCount: 0,
		pendingDestroyerSpawnTicks: 0,
		specialEnemiesSpawnedBeforeSwap: 0,
		destroyerSummonedBeforeSwap: 0,

		playerKills: {},
		kamikazeBossKills: 0,

		endReason: EndReason.Running
	};
}

/**
 * Snapshot profundo do WorldState — usado para checkpoints no replay.
 * Usa JSON clone por simplicidade; a compressão acontece na camada de persistência.
 */
export function snapshotWorld(world: WorldState): WorldState {
	return {
		tick: world.tick,
		rng: cloneRng(world.rng),
		nextId: world.nextId,
		bossCount: world.bossCount,
		nextKamikazeTick: world.nextKamikazeTick,
		nextRailgunTick: world.nextRailgunTick,
		debugInvincible: world.debugInvincible,
		kamikazeStartTick: world.kamikazeStartTick,
		railgunStartTick: world.railgunStartTick,

		player: { ...world.player },
		enemies: world.enemies.map((e) => ({ ...e })),
		playerBullets: world.playerBullets.map((b) => ({ ...b })),
		enemyBullets: world.enemyBullets.map((b) => ({ ...b })),
		powerUps: world.powerUps.map((p) => ({ ...p })),
		kamikazeWarning: world.kamikazeWarning ? { ...world.kamikazeWarning } : null,
		railguns: world.railguns.map((r) => ({ ...r })),

		backgroundTheme: world.backgroundTheme,
		blackHolePhase: world.blackHolePhase,
		blackHoleTicks: world.blackHoleTicks,

		score: world.score,
		nextBossScore: world.nextBossScore,
		nextSpawnTick: world.nextSpawnTick,
		ghostKillCount: world.ghostKillCount,
		pendingDestroyerSpawnTicks: world.pendingDestroyerSpawnTicks,
		specialEnemiesSpawnedBeforeSwap: world.specialEnemiesSpawnedBeforeSwap,
		destroyerSummonedBeforeSwap: world.destroyerSummonedBeforeSwap,
		playerKills: { ...world.playerKills },
		kamikazeBossKills: world.kamikazeBossKills,
		endReason: world.endReason
	};
}

export function restoreWorld(snapshot: WorldState): WorldState {
	return snapshotWorld(snapshot);
}

/** Informações mínimas do mundo necessárias para Phaser descrever o estado */
export function worldBounds() {
	return { width: WORLD_W, height: WORLD_H };
}
