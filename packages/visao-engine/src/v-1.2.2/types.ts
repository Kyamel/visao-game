import type { RngState } from './rng';
import {
	InputBits,
	EnemyKind,
	PowerUpKind,
	EndReason,
	EngineEventKind,
	type EngineConfig,
	type EngineEndReason,
	type EngineEvent,
	type EngineFrame,
	type GameOverReason,
	type InputFrame,
	type KamikazeEdge,
	type KamikazeWarning,
	type KillStats,
	type RunContext,
	type RunEndReason,
	type ChunkSimulationResult,
	type SimulationReason,
	type SimulationResult
} from '../types';

export { InputBits, EnemyKind, PowerUpKind, EndReason, EngineEventKind };
export type {
	EngineConfig,
	EngineEndReason,
	EngineEvent,
	EngineFrame,
	GameOverReason,
	InputFrame,
	KamikazeEdge,
	KamikazeWarning,
	KillStats,
	RunContext,
	RunEndReason,
	ChunkSimulationResult,
	SimulationReason,
	SimulationResult
};

/** Mutable player state within the simulation. */
export type PlayerState = {
	x: number;
	y: number;
	lives: number;
	invincibleUntilTick: number; // post-hit invincibility (not the shield power-up)
	shieldUntilTick: number;
	tripleShotUntilTick: number;
	fiveShotUntilTick: number;
	tripleScoreUntilTick: number;
	spinShotUntilTick: number;
	spinAngle: number; // current rotation angle in radians (SpinShot)
	lastShotTick: number;
};

export type EnemyState = {
	id: number;
	kind: EnemyKind;
	bossVariant?: number; // 0..n-1, boss only
	x: number;
	y: number;
	vx: number; // px per tick
	vy: number; // px per tick
	hp: number;
	maxHp: number; // used by the boss health bar
	hitRadius?: number; // cached static collision radius for this enemy kind
	points: number; // base score awarded on destruction
	fireCdTicks: number; // fire cooldown set at spawn time
	lastShotTick: number;
	fastShotTick?: number; // tick scheduled for a fast-bullet shot
	chasePlayer?: boolean; // Ghost only — if true, chases the player; if false, moves in a straight line. Set at spawn.
	fighterReturning?: boolean; // Fighter only — when true, is in the loop/ascend cycle.
	fighterReturnPhase?: 'loop' | 'ascend'; // Fighter only — current phase of the return cycle.
	fighterReturnSide?: -1 | 1; // Fighter only — side offset used while returning.
};

export type BulletState = {
	id: number;
	x: number;
	y: number;
	vx: number; // px per tick
	vy: number; // px per tick
	damage: number;
	fast?: boolean;
	orbitAsteroidId?: number; // if set, this bullet orbits the given asteroid
	orbitAngle?: number; // current orbit angle in radians
};

export type RailgunState = {
	id: number;
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	startTick: number;
	chargeTicks: number;
	fireTicks: number;
};

export type PowerUpState = {
	id: number;
	kind: PowerUpKind;
	x: number;
	y: number;
	vy: number; // px per tick — falls downward
};

/**
 * Estado completo e serializable do mundo em um determinado tick.
 * Dado seed + sequência de InputFrames, qualquer execução com o mesmo
 * WorldState inicial produz resultado idêntico.
 */
export type WorldState = {
	tick: number;
	rng: RngState;
	nextId: number; // auto-increment para IDs de entidades
	bossCount: number; // quantos bosses já spawnaram nesta run
	nextKamikazeTick: number;
	nextRailgunTick: number;
	debugInvincible: boolean;
	kamikazeStartTick: number | null;
	railgunStartTick: number | null;

	player: PlayerState;
	enemies: EnemyState[];
	playerBullets: BulletState[];
	enemyBullets: BulletState[];
	powerUps: PowerUpState[];
	kamikazeWarning: KamikazeWarning | null;
	railguns: RailgunState[];

	backgroundTheme: 'normal' | 'boss';
	blackHolePhase: 'idle' | 'triggered' | 'swap' | 'done';
	blackHoleTicks: number;

	score: number; // float; exibir como Math.floor(score)
	nextBossScore: number; // próximo threshold para spawnar boss

	nextSpawnTick: number; // tick do próximo spawn de inimigo regular

	/** Ghosts mortos rumo ao próximo Destroyer (0–2). Reseta ao invocar. */
	ghostKillCount: number;
	pendingDestroyerSpawnTicks: number;
	/** Quantos inimigos especiais (ghost) já nasceram antes da troca de cenário. */
	specialEnemiesSpawnedBeforeSwap: number;
	/** Quantos Destroyers já foram invocados antes da troca de cenário. */
	destroyerSummonedBeforeSwap: number;

	/** Kills diretas do jogador por tipo de inimigo (bala → hp <= 0). */
	playerKills: Partial<Record<EnemyKind, number>>;
	/** Vezes que um kamikaze deu o golpe final no boss. */
	kamikazeBossKills: number;

	endReason: EngineEndReason;
};
