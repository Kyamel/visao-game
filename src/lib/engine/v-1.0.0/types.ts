import type { RngState } from './rng';

/** Button bitmask applied each tick. */
export const enum InputBits {
	Up    = 1 << 0, // 1
	Down  = 1 << 1, // 2
	Left  = 1 << 2, // 4
	Right = 1 << 3, // 8
	// No fire button — the player fires automatically
}

/**
 * A button-state change event.
 * Only frames with a change are recorded; the server reconstructs intermediate
 * ticks by keeping the last known button state.
 */
export type InputFrame = {
	tick: number;
	buttons: number; // InputBits bitmask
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
	spinAngle: number;           // current rotation angle in radians (SpinShot)
	lastShotTick: number;
};

export enum EnemyKind {
	Fighter = 'fighter',
	Asteroid = 'asteroid',
	GoldenAsteroid = 'golden_asteroid',
	Kamikaze = 'kamikaze',
	Ghost = 'ghost',
	Boss = 'boss'
}

export type EnemyState = {
	id: number;
	kind: EnemyKind;
	bossVariant?: number; // 0..n-1, boss only
	x: number;
	y: number;
	vx: number; // px per tick
	vy: number; // px per tick
	hp: number;
	maxHp: number;       // used by the boss health bar
	points: number;      // base score awarded on destruction
	fireCdTicks: number; // fire cooldown set at spawn time
	lastShotTick: number;
	fastShotTick?: number; // tick scheduled for a fast-bullet shot
	chasePlayer?: boolean; // Ghost only — if true, chases the player; if false, moves in a straight line. Set at spawn.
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
	orbitAngle?: number;      // current orbit angle in radians
};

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
	coord: number; // x (top/bottom) ou y (left/right)
	locked: boolean;
	lockTick: number;
	spawnTick: number;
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
	vy: number; 	// px per tick — falls downward
};

export enum EndReason {
	Running = 'running',
	Death = 'death',
	Timeout = 'timeout',
	Finished = 'finished',
	Invalid = 'invalid'
}

// Subconjuntos de motivos, por contexto de uso.
export type EngineEndReason = EndReason.Running | EndReason.Death | EndReason.Timeout;
export type RunEndReason = EndReason.Death | EndReason.Timeout | EndReason.Finished;
export type SimulationReason = RunEndReason | EndReason.Invalid;
export type GameOverReason = EndReason.Death | EndReason.Timeout;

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

	score: number;         // float; exibir como Math.floor(score)
	nextBossScore: number; // próximo threshold para spawnar boss

	nextSpawnTick: number; // tick do próximo spawn de inimigo regular

	endReason: EngineEndReason;
};

/**
 * EngineFrame é o que o Phaser lê após cada step.
 * O Phaser NUNCA calcula colisões, spawns ou score — apenas exibe este frame.
 */
export type EngineFrame = {
	tick: number;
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
		warning?: boolean;
	}>;
	playerBullets: Array<{ id: number; x: number; y: number; vx: number; vy: number }>;
	enemyBullets:  Array<{ id: number; x: number; y: number; vx: number; vy: number; fast?: boolean }>;
	powerUps:      Array<{ id: number; kind: PowerUpKind; x: number; y: number }>;
	railguns:      Array<{
		id: number;
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		phase: 'charge' | 'fire';
	}>;
	score: number;        // float acumulado
	nextBossScore: number;
	kamikazeWarning: KamikazeWarning | null;
	events: EngineEvent[];
	endReason: EngineEndReason;
};

/**  Eventos - triggers para visual e áudio */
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
	GameOver = 'game_over'
}

/**
 * Phaser usa estes eventos para efeitos visuais e sons.
 * Nunca para alterar estado de jogo — isso é responsabilidade da engine.
 */
export type EngineEvent =
	| { kind: EngineEventKind.Shot; source: 'player' | 'enemy'; fast?: boolean }
	| { kind: EngineEventKind.PlayerHit; lives: number }
	| { kind: EngineEventKind.EnemyHit; enemyKind: EnemyKind; x: number; y: number; hp: number }
	| { kind: EngineEventKind.EnemyDestroyed; enemyId: number; enemyKind: EnemyKind; x: number; y: number; points: number }
	| { kind: EngineEventKind.PowerupCollected; powerKind: PowerUpKind }
	| { kind: EngineEventKind.BossSpawned; hp: number }
	| { kind: EngineEventKind.KamikazeWarning; edge: KamikazeEdge }
	| { kind: EngineEventKind.KamikazeSpawned }
	| { kind: EngineEventKind.RailgunCharge }
	| { kind: EngineEventKind.RailgunFire }
	| { kind: EngineEventKind.GameOver; reason: GameOverReason };

// Contratos de simulação
export type EngineConfig = {
	tickRate: number;
	worldWidth: number;
	worldHeight: number;
	playerLives: number;
};

export type RunContext = {
	runId: string;
	seed: string;
	engineVersion: string;
	config: EngineConfig;
};

export type SimulationResult = {
	finalTick: number;
	score: number; 	// Math.floor do score acumulado
	reason: SimulationReason;
	hash: string;  	// fingerprint do estado final para anti-cheat
};
