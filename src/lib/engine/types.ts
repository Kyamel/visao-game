/**
 * Public engine contract shared by all registered engine versions.
 *
 * Compatibility policy:
 * - This file is intentionally append-only for persisted gameplay compatibility.
 * - Historical runs and replays must remain decodable and renderable after new
 *   engine versions are introduced.
 * - Adding new enum members or optional fields is allowed when the rest of the
 *   app can handle them.
 * - Removing or renaming existing members is discouraged, because older engine
 *   versions may still emit them when replaying stored runs.
 * - If a concept disappears from newer engines, keep it here as a legacy value
 *   and document that it is retained for backward compatibility only.
 */

/** Button bitmask applied each tick. */
export const enum InputBits {
	Up = 1 << 0,
	Down = 1 << 1,
	Left = 1 << 2,
	Right = 1 << 3
}

/**
 * A button-state change event.
 * Only frames with a change are recorded; the server reconstructs intermediate
 * ticks by keeping the last known button state.
 */
export type InputFrame = {
	tick: number;
	buttons: number;
};

export enum EnemyKind {
	Fighter = 'fighter',
	Asteroid = 'asteroid',
	GoldenAsteroid = 'golden_asteroid',
	Kamikaze = 'kamikaze',
	Ghost = 'ghost',
	Boss = 'boss',
	Destroyer = 'destroyer'
}

export enum PowerUpKind {
	Shield = 'shield',
	TripleShot = 'triple_shot',
	TripleScore = 'triple_score',
	FiveShot = 'five_shot',
	SpinShot = 'spin_shot'
}

export type KamikazeEdge = 'top' | 'bottom' | 'left' | 'right';

export type KamikazeWarning = {
	edge: KamikazeEdge;
	coord: number;
	locked: boolean;
	lockTick: number;
	spawnTick: number;
};

export enum EndReason {
	Running = 'running',
	Death = 'death',
	Timeout = 'timeout',
	Finished = 'finished',
	Invalid = 'invalid'
}

export type EngineEndReason = EndReason.Running | EndReason.Death | EndReason.Timeout;
export type RunEndReason = EndReason.Death | EndReason.Timeout | EndReason.Finished;
export type SimulationReason = RunEndReason | EndReason.Invalid;
export type GameOverReason = EndReason.Death | EndReason.Timeout;

export type EngineFrame = {
	tick: number;
	backgroundTheme?: 'normal' | 'boss';
	blackHole?: {
		active: boolean;
		progress: number;
		complete: boolean;
	};
	player: {
		x: number;
		y: number;
		lives: number;
		shieldActive: boolean;
		shieldBlink: boolean;
		debugInvincible: boolean;
		invincible: boolean;
		tripleShotActive: boolean;
		fiveShotActive: boolean;
		tripleScoreActive: boolean;
		spinShotActive: boolean;
		spinAngle: number;
	};
	enemies: Array<{
		id: number;
		kind: EnemyKind;
		bossVariant?: number;
		x: number;
		y: number;
		vx: number;
		vy: number;
		hp: number;
		maxHp: number;
		hitRadius: number;
		warning?: boolean;
	}>;
	playerBullets: Array<{ id: number; x: number; y: number; vx: number; vy: number }>;
	enemyBullets: Array<{ id: number; x: number; y: number; vx: number; vy: number; fast?: boolean }>;
	powerUps: Array<{ id: number; kind: PowerUpKind; x: number; y: number }>;
	railguns: Array<{
		id: number;
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		phase: 'charge' | 'fire';
	}>;
	score: number;
	nextBossScore: number;
	kamikazeWarning: KamikazeWarning | null;
	events: EngineEvent[];
	endReason: EngineEndReason;
	/** Ghosts acumulados no HUD (0–2). Ausente em engines antigas. */
	ghostKillCount?: number;
	/** Raios de colisão emitidos pela engine - evita que o renderer importe constantes. */
	radii: {
		player: number;
		bullet: number;
		powerUp: number;
	};
};

/**
 * Public runtime frame consumed by the renderer and replay UI.
 *
 * Compatibility note:
 * - Existing fields should remain stable once persisted runs depend on them.
 * - Prefer additive evolution, such as optional fields or new enum members.
 * - If newer engines no longer use a field, it may remain here as legacy
 *   surface area so older versions can still replay correctly.
 */

export enum EngineEventKind {
	Shot = 'shot',
	PlayerHit = 'player_hit',
	EnemyHit = 'enemy_hit',
	EnemyDestroyed = 'enemy_destroyed',
	PowerupCollected = 'powerup_collected',
	BossSpawned = 'boss_spawned',
	KamikazeWarning = 'kamikaze_warning',
	KamikazeSpawned = 'kamikaze_spawned',
	RailgunCharge = 'railgun_charge',
	RailgunFire = 'railgun_fire',
	GameOver = 'game_over',
	GhostAccumulated = 'ghost_accumulated',
	DestroyerPreparing = 'destroyer_preparing',
	DestroyerSummoned = 'destroyer_summoned'
}

/**
 * Renderer-facing event stream emitted by an engine frame.
 *
 * LEGACY note:
 * Event variants should be treated as historical protocol values. Older
 * variants may remain here even if newer engines stop emitting them.
 */
export type EngineEvent =
	| { kind: EngineEventKind.Shot; source: 'player' | 'enemy'; fast?: boolean }
	| { kind: EngineEventKind.PlayerHit; lives: number }
	| { kind: EngineEventKind.EnemyHit; enemyKind: EnemyKind; x: number; y: number; hp: number }
	| {
			kind: EngineEventKind.EnemyDestroyed;
			enemyId: number;
			enemyKind: EnemyKind;
			x: number;
			y: number;
			points: number;
	  }
	| { kind: EngineEventKind.PowerupCollected; powerKind: PowerUpKind }
	| { kind: EngineEventKind.BossSpawned; hp: number }
	| { kind: EngineEventKind.KamikazeWarning; edge: KamikazeEdge }
	| { kind: EngineEventKind.KamikazeSpawned }
	| { kind: EngineEventKind.RailgunCharge }
	| { kind: EngineEventKind.RailgunFire }
	| { kind: EngineEventKind.GameOver; reason: GameOverReason; ghostBonus?: number }
	| { kind: EngineEventKind.GhostAccumulated; count: number; x: number; y: number }
	| { kind: EngineEventKind.DestroyerPreparing; x: number; y: number; count: number }
	| { kind: EngineEventKind.DestroyerSummoned; x: number; y: number };

export type EngineConfig = {
	tickRate: number;
	worldWidth: number;
	worldHeight: number;
	playerLives: number;
};

/**
 * Versioned run configuration stored alongside a run.
 *
 * Keep previously persisted fields readable by future code. New engines may
 * extend this shape, but older runs must remain valid.
 */

export type RunContext = {
	runId: string;
	seed: string;
	engineVersion: string;
	config: EngineConfig;
};

export type KillStats = {
	/** Kills diretas do jogador (bala → morte), por tipo de inimigo. */
	playerKills: Partial<Record<EnemyKind, number>>;
	/** Vezes que um kamikaze deu o golpe final no boss. */
	kamikazeBossKills: number;
};

export type ChunkSimulationResult = {
	finalTick: number;
	score: number;
	reason: EndReason.Running | SimulationReason;
	hash: string;
	checkpoint: unknown;
	/** Presente apenas em engines >= 1.2.0. */
	killStats?: KillStats;
};

export type SimulationResult = {
	finalTick: number;
	score: number;
	reason: SimulationReason;
	hash: string;
	/** Presente apenas em engines >= 1.2.0. */
	killStats?: KillStats;
};
