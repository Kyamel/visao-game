import type { RngState } from './rng';

/** Bitmask de botões por tick */
export const enum InputBits {
	Up    = 1 << 0, // 1
	Down  = 1 << 1, // 2
	Left  = 1 << 2, // 4
	Right = 1 << 3, // 8
	// Sem botão de tiro - o jogador dispara automaticamente
}

/**
 * Representa uma mudança de estado dos botões.
 * Apenas frames com mudança são registrados — o servidor reconstrói os ticks
 * intermediários mantendo o último estado conhecido dos botões.
 */
export type InputFrame = {
	tick: number;
	buttons: number; // InputBits bitmask
};

/**  Estado do mundo */
export type PlayerState = {
	x: number;
	y: number;
	lives: number;
	invincibleUntilTick: number; // invencibilidade pós-dano (não para escudo)
	shieldUntilTick: number;
	tripleShotUntilTick: number;
	fiveShotUntilTick: number;
	tripleScoreUntilTick: number;
	spinShotUntilTick: number;
	spinAngle: number;           // ângulo atual de rotação (radianos)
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
	bossVariant?: number; // 0..n-1, apenas para boss
	x: number;
	y: number;
	vx: number; // px/tick
	vy: number; // px/tick
	hp: number;
	maxHp: number;       // para a barra de vida do boss
	points: number;      // pontos base ao ser destruído
	fireCdTicks: number; // cooldown fixado no momento do spawn
	lastShotTick: number;
	fastShotTick?: number; // tick agendado para disparo rapido.
  chasePlayer?: boolean //para special enemies, se true, persegue o jogador; se false, move-se em linha reta. Determinado no spawn.
};

export type BulletState = {
	id: number;
	x: number;
	y: number;
	vx: number; // px/tick
	vy: number; // px/tick
	damage: number;
	fast?: boolean;
	orbitAsteroidId?: number; // se definido, orbita este asteroide
	orbitAngle?: number;      // ângulo atual da órbita (radianos)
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
	vy: number; 	// px/tick - cai para baixo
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
