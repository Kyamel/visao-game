/**
 * step.ts — núcleo da simulação determinística
 *
 * step(world, buttons) avança o mundo por exatamente um tick.
 * A função MUTA o WorldState in-place por eficiência.
 * Para snapshots use snapshotWorld() de world.ts antes de chamar step().
 *
 * Ordem de processamento por tick:
 *   1. Movimento do jogador
 *   2. Tiro automático do jogador
 *   3. Movimento das entidades (balas, inimigos, power-ups)
 *   4. Colisões (balas × inimigos, jogador × inimigos, jogador × balas, jogador × power-ups)
 *   5. Tiro dos inimigos
 *   6. Spawn de inimigos regulares
 *   7. Trigger de boss
 *   8. Score passivo
 *   9. Limpeza de entidades fora da tela
 *  10. Incremento de tick
 */

import {
	PLAYER_SPEED,
	PLAYER_R,
	PLAYER_FIRE_CD,
	PLAYER_BULLET_VY,
	PLAYER_BULLET_OFFSET_Y,
	PLAYER_DOUBLE_FIRE_OFFSET_X,
	FIGHTER_R,
	ASTEROID_R,
	ASTEROID_HP,
	BOSS_R,
	KAMIKAZE_R,
	EBULLET_R,
	FIGHTER_BULLET_SPEED,
	BOSS_BULLET_SPEED,
	ENEMY_BULLET_OFFSET_Y,
	ENEMY_FAST_BULLET_SPEED_MULT,
	ENEMY_FAST_BULLET_CHANCE_BASE,
	ENEMY_FAST_BULLET_CHANCE_M_SCALE,
	ENEMY_FAST_BULLET_CHANCE_MAX,
	ENEMY_FAST_BULLET_WARNING_TICKS,
	GHOST_HP,
	GHOST_POINTS,
	GHOST_ORBIT_RADIUS,
	GHOST_ORBIT_SPEED,
	GHOST_FOLLOW_DISTANCE,
	GHOST_FOLLOW_SPEED,
	GHOST_TURN_SMOOTH,
	POWERUP_R,
	POWERUP_VY,
	POWERUP_DURATION,
	FIVE_SHOT_DURATION,
	SPIN_SHOT_DURATION,
	SPIN_SHOT_FIRE_CD_MULT,
	SPIN_SHOT_ANGULAR_SPEED,
	HIT_INVINCIBILITY,
	FIGHTER_POINTS,
	ASTEROID_POINTS,
	KAMIKAZE_POINTS,
	BOSS_POINTS,
	BOSS_BONUS,
	BASE_PASSIVE_SCORE,
	FIGHTER_DROP_CHANCE,
	ASTEROID_DROP_CHANCE,
	BOSS_SPAWN_X,
	BOSS_SPAWN_Y,
	BOSS_SPAWN_VY,
	BOSS_MOVE_Y_MIN,
	BOSS_MOVE_Y_MAX,
	BOSS_MOVE_X_MIN,
	BOSS_MOVE_X_MAX,
	BOSS_MOVE_X_SPEED,
	BOSS_WANDER_SEG_TICKS,
	KAMIKAZE_AIM_TICKS,
	KAMIKAZE_LOCK_TICKS,
	KAMIKAZE_SPEED,
	KAMIKAZE_OFFSCREEN,
	KAMIKAZE_WARNING_MARGIN,
	KAMIKAZE_INTERVAL_MIN_TICKS,
	KAMIKAZE_INTERVAL_MAX_TICKS,
	KAMIKAZE_INTERVAL_M_SCALE,
	KAMIKAZE_INTERVAL_FLOOR_TICKS,
	RAILGUN_CHARGE_TICKS,
	RAILGUN_FIRE_TICKS,
	RAILGUN_INTERVAL_MIN_TICKS,
	RAILGUN_INTERVAL_MAX_TICKS,
	RAILGUN_INTERVAL_M_SCALE,
	RAILGUN_INTERVAL_FLOOR_TICKS,
	RAILGUN_TRIPLE_CHANCE_BASE,
	RAILGUN_TRIPLE_CHANCE_M_SCALE,
	RAILGUN_TRIPLE_CHANCE_MAX,
	RAILGUN_OVERLAP_CHANCE,
	RAILGUN_HIT_RADIUS,
	bossScoreForAppearance,
	SHIELD_DURATION,
	ENEMY_OFFSCREEN_Y,
	ENEMY_OFFSCREEN_X,
	BULLET_OFFSCREEN,
	POWERUP_OFFSCREEN_Y,
	MAX_TICKS,
	TICK_RATE,
	WORLD_W,
	WORLD_H,
	SPAWN_INTERVAL_MS_MIN,
	SPAWN_INTERVAL_MS_BASE,
	SPAWN_INTERVAL_M_SCALE,
	ENEMY_SPEED_BASE,
	ENEMY_SPEED_M_SCALE,
	ENEMY_SPEED_MAX,
	FIGHTER_RETURN_SCORE,
	FIGHTER_RETURN_TRIGGER_OFFSET,
	FIGHTER_RETURN_BEHIND_OFFSET,
	FIGHTER_RETURN_SIDE_OFFSET,
	FIGHTER_RETURN_EXIT_SIDE_OFFSET,
	FIGHTER_RETURN_ASCEND_TOP_Y,
	FIGHTER_RETURN_WAYPOINT_RADIUS,
	FIGHTER_RETURN_TURN_BLEND,
	FIGHTER_RETURN_MIN_SPEED,
	FIGHTER_RETURN_MAX_SPEED,
	FIGHTER_RETURN_OFFSCREEN_Y,
	ENEMY_DRIFT_MAX,
	ASTEROID_PROB_BASE,
	ASTEROID_PROB_M_SCALE,
	ASTEROID_PROB_MAX,
	GOLDEN_ASTEROID_PROB_BASE,
	GOLDEN_ASTEROID_PROB_M_SCALE,
	GOLDEN_ASTEROID_PROB_MAX,
	GOLDEN_ASTEROID_POINTS,
	GOLDEN_ASTEROID_DROP_CHANCE,
	GOLDEN_ASTEROID_ORBIT_RADIUS,
	GOLDEN_ASTEROID_ORBIT_ANGULAR_SPEED,
	GOLDEN_ASTEROID_ORBIT_COUNT,
	ASTEROID_GRAVITY_R,
	ASTEROID_GRAVITY_STRENGTH,
	ENEMY_FIRE_CD_MS_MIN,
	ENEMY_FIRE_CD_MS_BASE,
	ENEMY_FIRE_CD_M_SCALE,
	BOSS_FIRE_CD_MS_BASE,
	BOSS_FIRE_CD_MS_MIN,
	BOSS_FIRE_CD_SEC_SCALE,
	BLACK_HOLE_DURATION_TICKS,
	BLACK_HOLE_TRIGGER_SCORE,
	MAX_SPECIAL_ENEMIES_BEFORE_SCENE_SWAP,
	MAX_DESTROYER_BEFORE_SCENE_SWAP,
	GHOST_R,
	DESTROYER_R,
	DESTROYER_HP,
	DESTROYER_POINTS,
	DESTROYER_BULLET_SPEED,
	DESTROYER_FIRE_CD_MS_BASE,
	DESTROYER_FIRE_CD_MS_MIN,
	DESTROYER_FIRE_CD_SEC_SCALE,
	DESTROYER_GHOST_KILLS_REQUIRED,
	DESTROYER_PREP_DELAY_TICKS,
	DESTROYER_SPAWN_X,
	DESTROYER_SPAWN_Y,
	DESTROYER_SPAWN_VY,
	DESTROYER_MOVE_Y_MIN,
	DESTROYER_MOVE_Y_MAX,
	DESTROYER_MOVE_X_MIN,
	DESTROYER_MOVE_X_MAX,
	DESTROYER_MOVE_X_SPEED,
	DESTROYER_WANDER_SEG_TICKS,
	GHOST_BONUS_POINTS
} from './constants';
import { rngFloat, rngInt, rngBool } from './rng';
import {
	getCommonDifficultyMultiplier,
	getGhostSpawnChance,
	getGlobalDifficultyMultiplier,
	getKamikazeDifficultyMultiplier,
	getRailgunDifficultyMultiplier,
	kamikazeUnlocked,
	railgunUnlocked,
	powerUpUnlocked
} from './dificultSystem';
import { InputBits, EnemyKind, EngineEventKind, PowerUpKind, EndReason } from './types';
import type { KamikazeEdge } from './types';
import type { WorldState, EnemyState, BulletState, EngineFrame, EngineEvent } from './types';

type StepScratch = {
	events: EngineEvent[];
	emitEvents: boolean;
	removePB: Set<number>;
	removeE: Set<number>;
	removeEB: Set<number>;
	removePU: Set<number>;
	enemyById: Map<number, EnemyState>;
	asteroids: EnemyState[];
	frame: EngineFrame;
};

const scratchMap = new WeakMap<WorldState, StepScratch>();

function getScratch(world: WorldState): StepScratch {
	let scratch = scratchMap.get(world);
	if (scratch) return scratch;

	const events: EngineEvent[] = [];
	const frame: EngineFrame = {
		tick: 0,
		player: {
			x: 0,
			y: 0,
			lives: 0,
			shieldActive: false,
			shieldBlink: false,
			debugInvincible: false,
			invincible: false,
			tripleShotActive: false,
			fiveShotActive: false,
			tripleScoreActive: false,
			spinShotActive: false,
			spinAngle: 0
		},
		enemies: [],
		playerBullets: [],
		enemyBullets: [],
		powerUps: [],
		railguns: [],
		score: 0,
		nextBossScore: 0,
		kamikazeWarning: null,
		events,
		endReason: EndReason.Running,
		radii: { player: PLAYER_R, bullet: EBULLET_R, powerUp: POWERUP_R }
	};

	scratch = {
		events,
		emitEvents: true,
		removePB: new Set<number>(),
		removeE: new Set<number>(),
		removeEB: new Set<number>(),
		removePU: new Set<number>(),
		enemyById: new Map<number, EnemyState>(),
		asteroids: [],
		frame
	};
	scratchMap.set(world, scratch);
	return scratch;
}

function startBlackHoleTransition(world: WorldState): boolean {
	if (world.score < BLACK_HOLE_TRIGGER_SCORE) return false;
	if (world.blackHolePhase !== 'idle') return false;
	if (world.backgroundTheme !== 'normal') return false;

	world.blackHolePhase = 'triggered';
	world.blackHoleTicks = 0;
	world.enemies.length = 0;
	world.playerBullets.length = 0;
	world.enemyBullets.length = 0;
	world.powerUps.length = 0;
	world.railguns.length = 0;
	world.kamikazeWarning = null;
	world.pendingDestroyerSpawnTicks = 0;
	return true;
}

function stepBlackHoleTransition(world: WorldState): void {
	if (world.blackHolePhase === 'triggered') {
		world.blackHoleTicks += 1;
		if (world.blackHoleTicks >= BLACK_HOLE_DURATION_TICKS) {
			world.blackHolePhase = 'swap';
			world.backgroundTheme = 'boss';
		}
		return;
	}

	if (world.blackHolePhase === 'swap') {
		world.blackHolePhase = 'done';
	}
}

function clamp(v: number, lo: number, hi: number): number {
	return v < lo ? lo : v > hi ? hi : v;
}

function circlesOverlap(
	ax: number,
	ay: number,
	ar: number,
	bx: number,
	by: number,
	br: number
): boolean {
	const dx = ax - bx;
	const dy = ay - by;
	const rSum = ar + br;
	return dx * dx + dy * dy <= rSum * rSum;
}

function pointToSegmentDist(
	px: number,
	py: number,
	x1: number,
	y1: number,
	x2: number,
	y2: number
): number {
	const dx = x2 - x1;
	const dy = y2 - y1;
	const len2 = dx * dx + dy * dy;
	if (len2 === 0) return Math.hypot(px - x1, py - y1);
	const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
	const lx = x1 + t * dx;
	const ly = y1 + t * dy;
	return Math.hypot(px - lx, py - ly);
}

function lineThroughWorld(
	x0: number,
	y0: number,
	angle: number
): { x1: number; y1: number; x2: number; y2: number } {
	const dx = Math.cos(angle);
	const dy = Math.sin(angle);
	const points: Array<{ x: number; y: number; t: number }> = [];

	if (Math.abs(dx) > 1e-6) {
		let t = (0 - x0) / dx;
		let y = y0 + t * dy;
		if (y >= 0 && y <= WORLD_H) points.push({ x: 0, y, t });
		t = (WORLD_W - x0) / dx;
		y = y0 + t * dy;
		if (y >= 0 && y <= WORLD_H) points.push({ x: WORLD_W, y, t });
	}
	if (Math.abs(dy) > 1e-6) {
		let t = (0 - y0) / dy;
		let x = x0 + t * dx;
		if (x >= 0 && x <= WORLD_W) points.push({ x, y: 0, t });
		t = (WORLD_H - y0) / dy;
		x = x0 + t * dx;
		if (x >= 0 && x <= WORLD_W) points.push({ x, y: WORLD_H, t });
	}

	if (points.length < 2) {
		return { x1: x0, y1: y0, x2: x0, y2: y0 };
	}
	points.sort((a, b) => a.t - b.t);
	const a = points[0];
	const b = points[points.length - 1];
	return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
}

function clampMagnitude(vx: number, vy: number, minSpeed: number, maxSpeed: number): number {
	const speed = Math.hypot(vx, vy);
	if (speed === 0) return minSpeed;
	return clamp(speed, minSpeed, maxSpeed);
}

function enemyRadius(kind: EnemyKind): number {
	if (kind === EnemyKind.Boss) return BOSS_R;
	if (kind === EnemyKind.Ghost) return GHOST_R;
	if (kind === EnemyKind.Destroyer) return DESTROYER_R;
	if (kind === EnemyKind.Asteroid || kind === EnemyKind.GoldenAsteroid) return ASTEROID_R;
	if (kind === EnemyKind.Kamikaze) return KAMIKAZE_R;
	return FIGHTER_R;
}

function enemyHitRadius(enemy: EnemyState): number {
	if (enemy.hitRadius !== undefined) return enemy.hitRadius;
	const radius = enemyRadius(enemy.kind);
	enemy.hitRadius = radius;
	return radius;
}

function isPlayerProtected(world: WorldState): boolean {
	return (
		world.debugInvincible ||
		world.player.shieldUntilTick > world.tick ||
		world.player.invincibleUntilTick > world.tick
	);
}

function scoreMultiplier(world: WorldState): number {
	return world.player.tripleScoreUntilTick > world.tick ? 3 : 1;
}

function pointsForEnemy(world: WorldState, enemy: EnemyState): number {
	const bonus = enemy.kind === EnemyKind.Boss ? BOSS_BONUS : 0;
	return (enemy.points + bonus) * scoreMultiplier(world);
}

function registerEnemyDestroyed(
	world: WorldState,
	enemy: EnemyState,
	events: EngineEvent[] | null,
	points: number,
	addScore: boolean
): void {
	if (addScore) world.score += points;
	if (events) {
		events.push({
			kind: EngineEventKind.EnemyDestroyed,
			enemyId: enemy.id,
			enemyKind: enemy.kind,
			x: enemy.x,
			y: enemy.y,
			points: addScore ? points : 0
		});
	}
}

// Sub-sistemas

function stepPlayerMovement(world: WorldState, buttons: number): void {
	let dx = 0;
	let dy = 0;

	if (buttons & InputBits.Left) dx -= 1;
	if (buttons & InputBits.Right) dx += 1;
	if (buttons & InputBits.Up) dy -= 1;
	if (buttons & InputBits.Down) dy += 1;

	if (dx === 0 && dy === 0) return;

	const norm = Math.hypot(dx, dy);
	dx /= norm;
	dy /= norm;

	const speed = PLAYER_SPEED / TICK_RATE;
	world.player.x = clamp(world.player.x + dx * speed, PLAYER_R, WORLD_W - PLAYER_R);
	world.player.y = clamp(world.player.y + dy * speed, PLAYER_R, WORLD_H - PLAYER_R);
}

function stepPlayerFire(world: WorldState, events: EngineEvent[] | null): void {
	const spinShot = world.player.spinShotUntilTick > world.tick;
	const effectiveFireCD = spinShot
		? Math.max(1, Math.floor(PLAYER_FIRE_CD * SPIN_SHOT_FIRE_CD_MULT))
		: PLAYER_FIRE_CD;
	if (world.tick - world.player.lastShotTick < effectiveFireCD) return;

	const { x, y } = world.player;
	const tripleShot = world.player.tripleShotUntilTick > world.tick;
	const fiveShot = world.player.fiveShotUntilTick > world.tick;

	if (spinShot) {
		const angle = world.player.spinAngle;
		const speed = Math.abs(PLAYER_BULLET_VY);
		const bx = x + Math.cos(angle) * PLAYER_BULLET_OFFSET_Y;
		const by = y + Math.sin(angle) * PLAYER_BULLET_OFFSET_Y;
		world.playerBullets.push({
			id: world.nextId++,
			x: bx,
			y: by,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed,
			damage: 1
		});
	} else if (fiveShot) {
		const speed = Math.abs(PLAYER_BULLET_VY);
		const angles = [0, -30, 30, -60, 60];
		for (const angle of angles) {
			const rad = (angle * Math.PI) / 180;
			const vx = Math.sin(rad) * speed;
			const vy = -Math.cos(rad) * speed;
			world.playerBullets.push({
				id: world.nextId++,
				x,
				y: y - PLAYER_BULLET_OFFSET_Y,
				vx,
				vy,
				damage: 1
			});
		}
	} else if (tripleShot) {
		world.playerBullets.push({
			id: world.nextId++,
			x: x - PLAYER_DOUBLE_FIRE_OFFSET_X,
			y: y - PLAYER_BULLET_OFFSET_Y,
			vx: 0,
			vy: PLAYER_BULLET_VY,
			damage: 1
		});
		world.playerBullets.push({
			id: world.nextId++,
			x,
			y: y - PLAYER_BULLET_OFFSET_Y,
			vx: 0,
			vy: PLAYER_BULLET_VY,
			damage: 1
		});
		world.playerBullets.push({
			id: world.nextId++,
			x: x + PLAYER_DOUBLE_FIRE_OFFSET_X,
			y: y - PLAYER_BULLET_OFFSET_Y,
			vx: 0,
			vy: PLAYER_BULLET_VY,
			damage: 1
		});
	} else {
		world.playerBullets.push({
			id: world.nextId++,
			x,
			y: y - PLAYER_BULLET_OFFSET_Y,
			vx: 0,
			vy: PLAYER_BULLET_VY,
			damage: 1
		});
	}

	world.player.lastShotTick = world.tick;
	if (events) events.push({ kind: EngineEventKind.Shot, source: 'player' });
}

function stepFighterReturn(enemy: EnemyState, world: WorldState): boolean {
	if (enemy.kind !== EnemyKind.Fighter || world.score < FIGHTER_RETURN_SCORE) {
		return false;
	}

	if (!enemy.fighterReturning && enemy.y >= world.player.y + FIGHTER_RETURN_TRIGGER_OFFSET) {
		enemy.fighterReturning = true;
		enemy.fighterReturnSide = enemy.x <= world.player.x ? -1 : 1;
		enemy.fighterReturnPhase = 'loop';
	}

	if (!enemy.fighterReturning) return false;

	const side = enemy.fighterReturnSide ?? (enemy.x <= world.player.x ? -1 : 1);
	enemy.fighterReturnSide = side;
	const phase = enemy.fighterReturnPhase ?? 'loop';

	let targetX: number;
	let targetY: number;

	if (phase === 'loop') {
		targetX = clamp(
			world.player.x - side * FIGHTER_RETURN_EXIT_SIDE_OFFSET,
			FIGHTER_R,
			WORLD_W - FIGHTER_R
		);
		targetY = clamp(
			world.player.y + FIGHTER_RETURN_BEHIND_OFFSET,
			world.player.y + 24,
			WORLD_H - FIGHTER_R - 16
		);
	} else {
		targetX = clamp(
			world.player.x + side * FIGHTER_RETURN_SIDE_OFFSET,
			FIGHTER_R,
			WORLD_W - FIGHTER_R
		);
		targetY = FIGHTER_RETURN_ASCEND_TOP_Y;
	}

	const dx = targetX - enemy.x;
	const dy = targetY - enemy.y;
	const dist = Math.hypot(dx, dy);

	if (dist > 0) {
		const minSpeed = FIGHTER_RETURN_MIN_SPEED / TICK_RATE;
		const maxSpeed = FIGHTER_RETURN_MAX_SPEED / TICK_RATE;
		const speed = clampMagnitude(enemy.vx, enemy.vy, minSpeed, maxSpeed);
		const desiredVx = (dx / dist) * speed;
		const desiredVy = (dy / dist) * speed;
		enemy.vx += (desiredVx - enemy.vx) * FIGHTER_RETURN_TURN_BLEND;
		enemy.vy += (desiredVy - enemy.vy) * FIGHTER_RETURN_TURN_BLEND;
	}

	enemy.x += enemy.vx;
	enemy.y += enemy.vy;

	if (phase === 'loop' && dist <= FIGHTER_RETURN_WAYPOINT_RADIUS) {
		enemy.fighterReturnPhase = 'ascend';
	} else if (phase === 'ascend' && enemy.y <= FIGHTER_RETURN_ASCEND_TOP_Y) {
		enemy.fighterReturning = false;
		enemy.fighterReturnPhase = undefined;
		enemy.vy = Math.abs(enemy.vy);
	}

	return true;
}

function stepMoveEntities(world: WorldState, scratch: StepScratch): void {
	for (const b of world.playerBullets) {
		b.x += b.vx;
		b.y += b.vy;
	}

	let hasOrbitBullets = false;
	for (const b of world.enemyBullets) {
		if (b.orbitAsteroidId !== undefined) {
			hasOrbitBullets = true;
			continue; // posição gerenciada abaixo
		}
		b.x += b.vx;
		b.y += b.vy;
	}

	if (hasOrbitBullets) {
		const enemyById = scratch.enemyById;
		enemyById.clear();
		for (const enemy of world.enemies) {
			enemyById.set(enemy.id, enemy);
		}

		// Atualiza tiros em órbita do asteroide dourado
		const orbitSpeed = GOLDEN_ASTEROID_ORBIT_RADIUS * GOLDEN_ASTEROID_ORBIT_ANGULAR_SPEED;
		for (const b of world.enemyBullets) {
			if (b.orbitAsteroidId === undefined) continue;
			const asteroid = enemyById.get(b.orbitAsteroidId);
			if (!asteroid) {
				// Asteroide sumiu — solta o tiro na direção tangente
				b.vx = -Math.sin(b.orbitAngle!) * orbitSpeed;
				b.vy = Math.cos(b.orbitAngle!) * orbitSpeed;
				b.orbitAsteroidId = undefined;
				b.orbitAngle = undefined;
			} else {
				b.orbitAngle! += GOLDEN_ASTEROID_ORBIT_ANGULAR_SPEED;
				b.x = asteroid.x + Math.cos(b.orbitAngle!) * GOLDEN_ASTEROID_ORBIT_RADIUS;
				b.y = asteroid.y + Math.sin(b.orbitAngle!) * GOLDEN_ASTEROID_ORBIT_RADIUS;
				// Atualiza vx/vy com a direção tangente para o renderer girar o sprite corretamente
				b.vx = -Math.sin(b.orbitAngle!) * orbitSpeed;
				b.vy = Math.cos(b.orbitAngle!) * orbitSpeed;
			}
		}
	}

	for (const e of world.enemies) {
		if (e.kind === EnemyKind.Boss) {
			if (e.vy === 0) e.vy = BOSS_SPAWN_VY;
			let nextY = e.y + e.vy;
			if (nextY > BOSS_MOVE_Y_MAX) {
				nextY = BOSS_MOVE_Y_MAX;
				e.vy = -Math.abs(e.vy);
			} else if (nextY < BOSS_MOVE_Y_MIN) {
				nextY = BOSS_MOVE_Y_MIN;
				e.vy = Math.abs(e.vy);
			}
			e.y = nextY;

			const segment = Math.floor(world.tick / BOSS_WANDER_SEG_TICKS);
			const h = (Math.imul(e.id, 1664525) + Math.imul(segment, 1013904223)) >>> 0;
			const idle = (h & 0x7) === 0; // ~12.5% dos segmentos sem mover
			const t = h / 0xffffffff;
			const targetX = idle ? e.x : BOSS_MOVE_X_MIN + t * (BOSS_MOVE_X_MAX - BOSS_MOVE_X_MIN);
			const dx = targetX - e.x;
			const step = BOSS_MOVE_X_SPEED / TICK_RATE;
			if (Math.abs(dx) <= step) {
				e.x = targetX;
				e.vx = 0;
			} else {
				const dir = Math.sign(dx);
				e.x += dir * step;
				e.vx = dir * step;
			}
		} else if (e.kind === EnemyKind.Destroyer) {
			// Movimento caótico: vagueia horizontalmente em segmentos curtos,
			// bounce vertical entre DESTROYER_MOVE_Y_MIN e DESTROYER_MOVE_Y_MAX.
			if (e.vy === 0) e.vy = DESTROYER_SPAWN_VY;
			let nextY = e.y + e.vy;
			if (nextY > DESTROYER_MOVE_Y_MAX) {
				nextY = DESTROYER_MOVE_Y_MAX;
				e.vy = -Math.abs(e.vy);
			} else if (nextY < DESTROYER_MOVE_Y_MIN) {
				nextY = DESTROYER_MOVE_Y_MIN;
				e.vy = Math.abs(e.vy);
			}
			e.y = nextY;

			// Segmentos mais curtos que o Boss = movimento mais caótico
			const seg = Math.floor(world.tick / DESTROYER_WANDER_SEG_TICKS);
			const h = (Math.imul(e.id, 1664525) + Math.imul(seg, 1013904223)) >>> 0;
			const t = h / 0xffffffff;
			const targetX = DESTROYER_MOVE_X_MIN + t * (DESTROYER_MOVE_X_MAX - DESTROYER_MOVE_X_MIN);
			const dx = targetX - e.x;
			const spd = DESTROYER_MOVE_X_SPEED / TICK_RATE;
			if (Math.abs(dx) <= spd) {
				e.x = targetX;
				e.vx = 0;
			} else {
				const dir = Math.sign(dx);
				e.x += dir * spd;
				e.vx = dir * spd;
			}
		} else if (e.kind === EnemyKind.Ghost) {
			const toPlayerX = world.player.x - e.x;
			const toPlayerY = world.player.y - e.y;
			const distToPlayer = Math.hypot(toPlayerX, toPlayerY);

			if (!e.chasePlayer && distToPlayer <= GHOST_FOLLOW_DISTANCE) {
				e.chasePlayer = true;
			}

			if (e.chasePlayer) {
				const currentAngle = Math.atan2(e.y - world.player.y, e.x - world.player.x);
				const nextAngle = currentAngle + GHOST_ORBIT_SPEED;
				const blendedRadius =
					distToPlayer + (GHOST_ORBIT_RADIUS - distToPlayer) * GHOST_TURN_SMOOTH;

				const targetX = world.player.x + Math.cos(nextAngle) * blendedRadius;
				const targetY = world.player.y + Math.sin(nextAngle) * blendedRadius;

				const moveX = targetX - e.x;
				const moveY = targetY - e.y;
				const moveDist = Math.hypot(moveX, moveY);
				const maxStep = GHOST_FOLLOW_SPEED / TICK_RATE;

				if (moveDist > maxStep && moveDist > 0) {
					const nx = moveX / moveDist;
					const ny = moveY / moveDist;
					e.vx = nx * maxStep;
					e.vy = ny * maxStep;
					e.x += e.vx;
					e.y += e.vy;
				} else {
					e.vx = moveX;
					e.vy = moveY;
					e.x = targetX;
					e.y = targetY;
				}
				continue;
			}

			e.x += e.vx;
			e.y += e.vy;
		} else if (stepFighterReturn(e, world)) {
			continue;
		} else {
			e.x += e.vx;
			e.y += e.vy;
		}
	}
	for (const p of world.powerUps) {
		p.y += p.vy;
	}
}

/**
 * Applies gravitational deflection from asteroid-type enemies to a bullet array.
 * Orbiting bullets (`orbitAsteroidId !== undefined`) are skipped so the
 * golden asteroid's built-in rotating projectiles keep their own movement
 * system without picking up extra curvature.
 */
function applyGravityToBullets(bullets: BulletState[], asteroids: EnemyState[]): void {
	for (const bullet of bullets) {
		if (bullet.orbitAsteroidId !== undefined) continue;
		for (const enemy of asteroids) {
			const dx = enemy.x - bullet.x;
			const dy = enemy.y - bullet.y;
			const dist2 = dx * dx + dy * dy;
			if (dist2 > ASTEROID_GRAVITY_R * ASTEROID_GRAVITY_R) continue;
			if (dist2 < ASTEROID_R * ASTEROID_R) continue;
			const dist = Math.sqrt(dist2);
			bullet.vx += (dx / dist) * ASTEROID_GRAVITY_STRENGTH;
			bullet.vy += (dy / dist) * ASTEROID_GRAVITY_STRENGTH;
		}
	}
}

/** Applies asteroid gravity to player bullets only. */
function stepGravityField(world: WorldState, scratch: StepScratch): void {
	if (world.playerBullets.length === 0) return;

	const asteroids = scratch.asteroids;
	asteroids.length = 0;
	for (const enemy of world.enemies) {
		if (enemy.kind === EnemyKind.Asteroid || enemy.kind === EnemyKind.GoldenAsteroid) {
			asteroids.push(enemy);
		}
	}
	if (asteroids.length === 0) return;

	applyGravityToBullets(world.playerBullets, asteroids);
}

/**
 * Removes items whose `id` is in `remove` from `items` in-place.
 * Mutates the array directly to avoid allocation.
 */
function compactById<T extends { id: number }>(items: T[], remove: Set<number>): void {
	if (remove.size === 0) return;
	let w = 0;
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!remove.has(item.id)) {
			items[w++] = item;
		}
	}
	items.length = w;
}

/**
 * Converts orbiting bullets attached to `asteroidId` into free-moving bullets.
 * Each bullet is given a tangential velocity matching its orbital speed at the
 * moment of release, so it continues in the direction it was travelling.
 */
function releaseOrbitBullets(world: WorldState, asteroidId: number): void {
	const speed = GOLDEN_ASTEROID_ORBIT_RADIUS * GOLDEN_ASTEROID_ORBIT_ANGULAR_SPEED;
	for (const b of world.enemyBullets) {
		if (b.orbitAsteroidId !== asteroidId) continue;
		b.vx = -Math.sin(b.orbitAngle!) * speed;
		b.vy = Math.cos(b.orbitAngle!) * speed;
		b.orbitAsteroidId = undefined;
		b.orbitAngle = undefined;
	}
}

/** Spawna um Destroyer em um ponto fixo da tela. */
function spawnDestroyer(
	world: WorldState,
	events: EngineEvent[] | null,
	spawnY = DESTROYER_SPAWN_Y
): void {
	if (
		world.score < BLACK_HOLE_TRIGGER_SCORE &&
		world.destroyerSummonedBeforeSwap >= MAX_DESTROYER_BEFORE_SCENE_SWAP
	) {
		return;
	}

	const elapsedSec = world.tick / TICK_RATE;
	const fireCdMs = Math.max(
		DESTROYER_FIRE_CD_MS_MIN,
		DESTROYER_FIRE_CD_MS_BASE - Math.floor(elapsedSec * DESTROYER_FIRE_CD_SEC_SCALE)
	);
	const fireCdTicks = Math.max(1, Math.round(fireCdMs / (1000 / TICK_RATE)));

	world.enemies.push({
		id: world.nextId++,
		kind: EnemyKind.Destroyer,
		hitRadius: DESTROYER_R,
		x: DESTROYER_SPAWN_X,
		y: spawnY,
		vx: 0,
		vy: DESTROYER_SPAWN_VY,
		hp: DESTROYER_HP,
		maxHp: DESTROYER_HP,
		points: DESTROYER_POINTS,
		fireCdTicks,
		lastShotTick: world.tick
	});
	if (events) {
		events.push({ kind: EngineEventKind.DestroyerSummoned, x: DESTROYER_SPAWN_X, y: spawnY });
	}
	if (world.score < BLACK_HOLE_TRIGGER_SCORE) {
		world.destroyerSummonedBeforeSwap += 1;
	}
}

/**
 * Resolves all collisions for the current tick:
 * player bullets vs enemies, enemy bullets vs player, player vs enemies,
 * and player vs power-ups.
 */
function stepCollisions(
	world: WorldState,
	events: EngineEvent[] | null,
	scratch: StepScratch
): void {
	const removePB = scratch.removePB; // player bullets
	const removeE = scratch.removeE; // enemies
	const removeEB = scratch.removeEB; // enemy bullets
	const removePU = scratch.removePU; // power-ups

	removePB.clear();
	removeE.clear();
	removeEB.clear();
	removePU.clear();

	// 1. Balas do jogador × inimigos
	for (const bullet of world.playerBullets) {
		if (removePB.size > 0 && removePB.has(bullet.id)) continue;
		for (const enemy of world.enemies) {
			if (removeE.size > 0 && removeE.has(enemy.id)) continue;
			if (!circlesOverlap(bullet.x, bullet.y, EBULLET_R, enemy.x, enemy.y, enemyHitRadius(enemy)))
				continue;

			removePB.add(bullet.id);
			enemy.hp -= bullet.damage;

			if (enemy.hp <= 0) {
				removeE.add(enemy.id);
				const points = pointsForEnemy(world, enemy);
				registerEnemyDestroyed(world, enemy, events, points, true);

				// Contabiliza kill direto do jogador
				world.playerKills[enemy.kind] = (world.playerKills[enemy.kind] ?? 0) + 1;

				if (enemy.kind === EnemyKind.Boss) {
					// Primeiro boss aos 4k, depois 20k, 36k, e segue a cada 16k.
					world.nextBossScore = bossScoreForAppearance(world.bossCount);
				} else if (enemy.kind === EnemyKind.Ghost) {
					// Ghosts acumulam no HUD; a cada 3 mortes invoca um Destroyer.
					const canPrepareDestroyer =
						world.score >= BLACK_HOLE_TRIGGER_SCORE ||
						world.destroyerSummonedBeforeSwap < MAX_DESTROYER_BEFORE_SCENE_SWAP;
					if (canPrepareDestroyer) {
						world.ghostKillCount++;
						if (world.ghostKillCount >= DESTROYER_GHOST_KILLS_REQUIRED) {
							world.ghostKillCount = 0;
							world.pendingDestroyerSpawnTicks = DESTROYER_PREP_DELAY_TICKS;
							if (events) {
								events.push({
									kind: EngineEventKind.DestroyerPreparing,
									x: enemy.x,
									y: enemy.y,
									count: DESTROYER_GHOST_KILLS_REQUIRED
								});
							}
						} else {
							if (events) {
								events.push({
									kind: EngineEventKind.GhostAccumulated,
									count: world.ghostKillCount,
									x: enemy.x,
									y: enemy.y
								});
							}
						}
					} else {
						world.ghostKillCount = 0;
					}
				} else if (enemy.kind !== EnemyKind.Kamikaze && enemy.kind !== EnemyKind.Destroyer) {
					trySpawnPowerUp(world, enemy);
					if (enemy.kind === EnemyKind.GoldenAsteroid) releaseOrbitBullets(world, enemy.id);
				}
			}
			if (enemy.hp > 0) {
				if (events) {
					events.push({
						kind: EngineEventKind.EnemyHit,
						enemyKind: enemy.kind,
						x: enemy.x,
						y: enemy.y,
						hp: enemy.hp
					});
				}
			}
			break; // uma bala destrói apenas um inimigo
		}
	}

	// 1b. Kamikaze × jogador / inimigos
	for (const kamikaze of world.enemies) {
		if (kamikaze.kind !== EnemyKind.Kamikaze) continue;
		if (removeE.size > 0 && removeE.has(kamikaze.id)) continue;

		const hitPlayer = circlesOverlap(
			world.player.x,
			world.player.y,
			PLAYER_R,
			kamikaze.x,
			kamikaze.y,
			enemyHitRadius(kamikaze)
		);
		if (hitPlayer) {
			removeE.add(kamikaze.id);
			if (!isPlayerProtected(world)) {
				applyDamageToPlayer(world, 1, events);
			}
			registerEnemyDestroyed(world, kamikaze, events, 0, false);
			continue;
		}

		for (const enemy of world.enemies) {
			if (enemy.kind === EnemyKind.Kamikaze) continue;
			if (removeE.size > 0 && removeE.has(enemy.id)) continue;
			if (
				!circlesOverlap(
					kamikaze.x,
					kamikaze.y,
					enemyHitRadius(kamikaze),
					enemy.x,
					enemy.y,
					enemyHitRadius(enemy)
				)
			) {
				continue;
			}

			removeE.add(kamikaze.id);

			const kamikazePoints = pointsForEnemy(world, kamikaze);
			registerEnemyDestroyed(world, kamikaze, events, kamikazePoints, true);

			enemy.hp -= 10;
			if (enemy.hp <= 0) {
				removeE.add(enemy.id);
				const enemyPoints = pointsForEnemy(world, enemy);
				registerEnemyDestroyed(world, enemy, events, enemyPoints, true);
				if (enemy.kind === EnemyKind.Boss) {
					world.nextBossScore = bossScoreForAppearance(world.bossCount);
					// Kamikaze deu o golpe final no boss
					world.kamikazeBossKills++;
				} else {
					trySpawnPowerUp(world, enemy);
				}
			} else {
				if (events) {
					events.push({
						kind: EngineEventKind.EnemyHit,
						enemyKind: enemy.kind,
						x: enemy.x,
						y: enemy.y,
						hp: enemy.hp
					});
				}
			}
			break;
		}
	}

	// 2. Jogador × inimigos (colisão direta destrói o inimigo)
	if (!isPlayerProtected(world)) {
		for (const enemy of world.enemies) {
			if (removeE.size > 0 && removeE.has(enemy.id)) continue;
			if (
				!circlesOverlap(
					world.player.x,
					world.player.y,
					PLAYER_R,
					enemy.x,
					enemy.y,
					enemyHitRadius(enemy)
				)
			)
				continue;

			removeE.add(enemy.id);
			const damage = enemy.kind === EnemyKind.Boss ? 2 : 1;
			applyDamageToPlayer(world, damage, events);
			if (world.endReason !== EndReason.Running) break;
		}
	}

	// 3. Jogador × balas inimigas
	if (!isPlayerProtected(world) && world.endReason === EndReason.Running) {
		for (const bullet of world.enemyBullets) {
			if (removeEB.size > 0 && removeEB.has(bullet.id)) continue;
			if (!circlesOverlap(world.player.x, world.player.y, PLAYER_R, bullet.x, bullet.y, EBULLET_R))
				continue;

			removeEB.add(bullet.id);
			applyDamageToPlayer(world, bullet.damage, events);
			if (world.endReason !== EndReason.Running) break;
		}
	}

	// 3b. Jogador × railgun (fase de disparo)
	if (!isPlayerProtected(world) && world.endReason === EndReason.Running) {
		for (const r of world.railguns) {
			const age = world.tick - r.startTick;
			if (age < r.chargeTicks || age >= r.chargeTicks + r.fireTicks) continue;
			const dist = pointToSegmentDist(world.player.x, world.player.y, r.x1, r.y1, r.x2, r.y2);
			if (dist > RAILGUN_HIT_RADIUS) continue;
			applyDamageToPlayer(world, 1, events);
			break;
		}
	}

	// 4. Jogador × power-ups
	for (const pu of world.powerUps) {
		if (removePU.size > 0 && removePU.has(pu.id)) continue;
		if (!circlesOverlap(world.player.x, world.player.y, PLAYER_R, pu.x, pu.y, POWERUP_R)) continue;

		removePU.add(pu.id);
		applyPowerUp(world, pu.kind);
		if (events) events.push({ kind: EngineEventKind.PowerupCollected, powerKind: pu.kind });
	}

	// Remove entidades in-place
	compactById(world.playerBullets, removePB);
	compactById(world.enemies, removeE);
	compactById(world.enemyBullets, removeEB);
	compactById(world.powerUps, removePU);
}

function stepEnemyFire(world: WorldState, events: EngineEvent[] | null): void {
	for (const enemy of world.enemies) {
		if (
			enemy.kind === EnemyKind.Asteroid ||
			enemy.kind === EnemyKind.Kamikaze ||
			enemy.kind === EnemyKind.Ghost
		)
			continue;

		// Destroyer: dispara 5 tiros espalhados para baixo, sem mira no player
		if (enemy.kind === EnemyKind.Destroyer) {
			if (world.tick - enemy.lastShotTick < enemy.fireCdTicks) continue;
			const speed = DESTROYER_BULLET_SPEED / TICK_RATE;
			const angles = [0, -25, 25, -50, 50];
			for (const angleDeg of angles) {
				const rad = (angleDeg * Math.PI) / 180;
				world.enemyBullets.push({
					id: world.nextId++,
					x: enemy.x,
					y: enemy.y + ENEMY_BULLET_OFFSET_Y,
					vx: Math.sin(rad) * speed,
					vy: Math.cos(rad) * speed, // positivo = para baixo
					damage: 1
				});
			}
			enemy.lastShotTick = world.tick;
			if (events) events.push({ kind: EngineEventKind.Shot, source: 'enemy', fast: false });
			continue;
		}

		if (enemy.fastShotTick !== undefined) {
			if (world.tick >= enemy.fastShotTick) {
				const dx = world.player.x - enemy.x;
				const dy = world.player.y - enemy.y;
				const dist = Math.hypot(dx, dy);
				enemy.fastShotTick = undefined;
				if (dist === 0) {
					enemy.lastShotTick = world.tick;
					continue;
				}
				const baseSpeed = enemy.kind === EnemyKind.Boss ? BOSS_BULLET_SPEED : FIGHTER_BULLET_SPEED;
				const speed = (baseSpeed * ENEMY_FAST_BULLET_SPEED_MULT) / TICK_RATE;
				world.enemyBullets.push({
					id: world.nextId++,
					x: enemy.x,
					y: enemy.y + ENEMY_BULLET_OFFSET_Y,
					vx: (dx / dist) * speed,
					vy: (dy / dist) * speed,
					damage: enemy.kind === EnemyKind.Boss ? 2 : 1,
					fast: true
				});
				enemy.lastShotTick = world.tick;
				if (events) events.push({ kind: EngineEventKind.Shot, source: 'enemy', fast: true });
			}
			continue;
		}

		if (world.tick - enemy.lastShotTick < enemy.fireCdTicks) continue;

		const dx = world.player.x - enemy.x;
		const dy = world.player.y - enemy.y;
		const dist = Math.hypot(dx, dy);
		if (dist === 0) continue;

		const m = getCommonDifficultyMultiplier(world.score);
		const fastChance = Math.min(
			ENEMY_FAST_BULLET_CHANCE_MAX,
			ENEMY_FAST_BULLET_CHANCE_BASE + m * ENEMY_FAST_BULLET_CHANCE_M_SCALE
		);
		if (rngBool(world.rng, fastChance)) {
			enemy.fastShotTick = world.tick + ENEMY_FAST_BULLET_WARNING_TICKS;
			continue;
		}
		const baseSpeed = enemy.kind === EnemyKind.Boss ? BOSS_BULLET_SPEED : FIGHTER_BULLET_SPEED;
		const speed = baseSpeed / TICK_RATE;

		world.enemyBullets.push({
			id: world.nextId++,
			x: enemy.x,
			y: enemy.y + ENEMY_BULLET_OFFSET_Y,
			vx: (dx / dist) * speed,
			vy: (dy / dist) * speed,
			damage: enemy.kind === EnemyKind.Boss ? 2 : 1
		});

		enemy.lastShotTick = world.tick;
		if (events) events.push({ kind: EngineEventKind.Shot, source: 'enemy', fast: false });
	}
}
//spawn de inimigos regulares (fighters e asteroids) baseado em timer e dificuldade
function stepEnemySpawn(world: WorldState): void {
	if (world.tick < world.nextSpawnTick) return;

	const mCommon = getCommonDifficultyMultiplier(world.score);

	const intervalMs = Math.max(
		SPAWN_INTERVAL_MS_MIN,
		SPAWN_INTERVAL_MS_BASE - mCommon * SPAWN_INTERVAL_M_SCALE
	);
	const intervalTicks = Math.max(1, Math.round(intervalMs / (1000 / TICK_RATE)));
	world.nextSpawnTick = world.tick + intervalTicks;

	const asteroidChance = Math.min(
		ASTEROID_PROB_MAX,
		ASTEROID_PROB_BASE + mCommon * ASTEROID_PROB_M_SCALE
	);
	const goldenChance = Math.min(
		GOLDEN_ASTEROID_PROB_MAX,
		GOLDEN_ASTEROID_PROB_BASE + mCommon * GOLDEN_ASTEROID_PROB_M_SCALE
	);
	const canSpawnSpecialBeforeSwap =
		world.score >= BLACK_HOLE_TRIGGER_SCORE ||
		world.specialEnemiesSpawnedBeforeSwap < MAX_SPECIAL_ENEMIES_BEFORE_SCENE_SWAP;
	const ghostChance = canSpawnSpecialBeforeSwap ? getGhostSpawnChance(world.score) : 0;

	const roll = rngFloat(world.rng);
	let kind: EnemyKind = EnemyKind.Fighter;
	if (roll < goldenChance) {
		kind = EnemyKind.GoldenAsteroid;
	} else if (roll < goldenChance + asteroidChance) {
		kind = EnemyKind.Asteroid;
	} else {
		const regularPool = Math.max(1e-6, 1 - goldenChance - asteroidChance);
		const regularRoll = (roll - goldenChance - asteroidChance) / regularPool;
		if (regularRoll < ghostChance) {
			kind = EnemyKind.Ghost;
		}
	}

	if (kind === EnemyKind.Ghost && world.score < BLACK_HOLE_TRIGGER_SCORE) {
		world.specialEnemiesSpawnedBeforeSwap += 1;
	}

	const speedPxS = Math.min(ENEMY_SPEED_BASE + mCommon * ENEMY_SPEED_M_SCALE, ENEMY_SPEED_MAX);
	const fireCdMs = Math.max(
		ENEMY_FIRE_CD_MS_MIN,
		ENEMY_FIRE_CD_MS_BASE - mCommon * ENEMY_FIRE_CD_M_SCALE
	);
	const fireCdTicks = Math.max(1, Math.round(fireCdMs / (1000 / TICK_RATE)));

	const x = rngInt(world.rng, 40, WORLD_W - 40);
	const vx = rngInt(world.rng, -ENEMY_DRIFT_MAX, ENEMY_DRIFT_MAX) / TICK_RATE;

	const hp =
		kind === EnemyKind.Asteroid || kind === EnemyKind.GoldenAsteroid
			? ASTEROID_HP
			: kind === EnemyKind.Ghost
				? GHOST_HP
				: 1;

	const points =
		kind === EnemyKind.GoldenAsteroid
			? GOLDEN_ASTEROID_POINTS
			: kind === EnemyKind.Asteroid
				? ASTEROID_POINTS
				: kind === EnemyKind.Ghost
					? GHOST_POINTS
					: FIGHTER_POINTS;

	const enemyId = world.nextId++;
	world.enemies.push({
		id: enemyId,
		kind,
		hitRadius: enemyRadius(kind),
		x,
		y: -40,
		vx,
		vy: speedPxS / TICK_RATE,
		hp,
		maxHp: hp,
		points,
		fireCdTicks,
		lastShotTick: 0,
		chasePlayer: kind === EnemyKind.Ghost ? false : undefined
	});

	if (kind === EnemyKind.GoldenAsteroid) {
		const baseAngle = rngFloat(world.rng) * Math.PI * 2;
		for (let i = 0; i < GOLDEN_ASTEROID_ORBIT_COUNT; i++) {
			const angle = baseAngle + (i * 2 * Math.PI) / GOLDEN_ASTEROID_ORBIT_COUNT;
			world.enemyBullets.push({
				id: world.nextId++,
				x: x + Math.cos(angle) * GOLDEN_ASTEROID_ORBIT_RADIUS,
				y: -40 + Math.sin(angle) * GOLDEN_ASTEROID_ORBIT_RADIUS,
				vx: 0,
				vy: 0,
				damage: 1,
				orbitAsteroidId: enemyId,
				orbitAngle: angle
			});
		}
	}
}

function kamikazeCoordForEdge(world: WorldState, edge: KamikazeEdge): number {
	const coord = edge === 'top' || edge === 'bottom' ? world.player.x : world.player.y;
	const min = KAMIKAZE_WARNING_MARGIN;
	const max =
		edge === 'top' || edge === 'bottom'
			? WORLD_W - KAMIKAZE_WARNING_MARGIN
			: WORLD_H - KAMIKAZE_WARNING_MARGIN;
	return clamp(coord, min, max);
}

function spawnKamikaze(world: WorldState, edge: KamikazeEdge, coord: number): void {
	const speed = KAMIKAZE_SPEED / TICK_RATE;
	let x: number;
	let y: number;
	let vx = 0;
	let vy = 0;

	if (edge === 'top') {
		x = coord;
		y = -KAMIKAZE_OFFSCREEN;
		vy = speed;
	} else if (edge === 'bottom') {
		x = coord;
		y = WORLD_H + KAMIKAZE_OFFSCREEN;
		vy = -speed;
	} else if (edge === 'left') {
		x = -KAMIKAZE_OFFSCREEN;
		y = coord;
		vx = speed;
	} else {
		x = WORLD_W + KAMIKAZE_OFFSCREEN;
		y = coord;
		vx = -speed;
	}

	world.enemies.push({
		id: world.nextId++,
		kind: EnemyKind.Kamikaze,
		hitRadius: KAMIKAZE_R,
		x,
		y,
		vx,
		vy,
		hp: 1,
		maxHp: 1,
		points: KAMIKAZE_POINTS,
		fireCdTicks: 0,
		lastShotTick: 0
	});
}

function nextRailgunDelayTicks(world: WorldState): number {
	const m = getRailgunDifficultyMultiplier(world.railgunStartTick, world.tick);
	const scale = Math.max(1, m * RAILGUN_INTERVAL_M_SCALE);
	const minTicks = Math.max(
		RAILGUN_INTERVAL_FLOOR_TICKS,
		Math.round(RAILGUN_INTERVAL_MIN_TICKS / scale)
	);
	const maxTicks = Math.max(minTicks + 1, Math.round(RAILGUN_INTERVAL_MAX_TICKS / scale));
	return rngInt(world.rng, minTicks, maxTicks);
}

function createRailgun(world: WorldState, x: number, y: number, angle: number): void {
	const seg = lineThroughWorld(x, y, angle);
	world.railguns.push({
		id: world.nextId++,
		x1: seg.x1,
		y1: seg.y1,
		x2: seg.x2,
		y2: seg.y2,
		startTick: world.tick,
		chargeTicks: RAILGUN_CHARGE_TICKS,
		fireTicks: RAILGUN_FIRE_TICKS
	});
}

function spawnRailgunGroup(world: WorldState): number {
	const m = getRailgunDifficultyMultiplier(world.railgunStartTick, world.tick);
	const tripleChance = Math.min(
		RAILGUN_TRIPLE_CHANCE_MAX,
		RAILGUN_TRIPLE_CHANCE_BASE + m * RAILGUN_TRIPLE_CHANCE_M_SCALE
	);
	const triple = rngBool(world.rng, tripleChance);
	if (!triple) {
		const x = rngFloat(world.rng) * WORLD_W;
		const y = rngFloat(world.rng) * WORLD_H;
		const angle = rngFloat(world.rng) * Math.PI * 2;
		createRailgun(world, x, y, angle);
		return 1;
	}

	const p0 = { x: rngFloat(world.rng) * WORLD_W, y: rngFloat(world.rng) * WORLD_H };
	const p1 = { x: rngFloat(world.rng) * WORLD_W, y: rngFloat(world.rng) * WORLD_H };
	const p2 = { x: rngFloat(world.rng) * WORLD_W, y: rngFloat(world.rng) * WORLD_H };

	const mid01 = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 };
	const mid12 = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
	const mid20 = { x: (p2.x + p0.x) * 0.5, y: (p2.y + p0.y) * 0.5 };

	createRailgun(world, mid01.x, mid01.y, Math.atan2(p1.y - p0.y, p1.x - p0.x));
	createRailgun(world, mid12.x, mid12.y, Math.atan2(p2.y - p1.y, p2.x - p1.x));
	createRailgun(world, mid20.x, mid20.y, Math.atan2(p0.y - p2.y, p0.x - p2.x));
	return 3;
}

function stepKamikaze(world: WorldState, events: EngineEvent[] | null): void {
	if (!kamikazeUnlocked(world.score)) return;
	if (world.kamikazeStartTick === null) {
		world.kamikazeStartTick = world.tick;
	}
	if (world.kamikazeWarning) {
		const warning = world.kamikazeWarning;
		if (world.tick < warning.lockTick) {
			warning.coord = kamikazeCoordForEdge(world, warning.edge);
		} else {
			warning.locked = true;
		}
		if (world.tick >= warning.spawnTick) {
			spawnKamikaze(world, warning.edge, warning.coord);
			world.kamikazeWarning = null;
			const m = getKamikazeDifficultyMultiplier(world.kamikazeStartTick, world.tick);
			const scale = Math.max(1, m * KAMIKAZE_INTERVAL_M_SCALE);
			const minTicks = Math.max(
				KAMIKAZE_INTERVAL_FLOOR_TICKS,
				Math.round(KAMIKAZE_INTERVAL_MIN_TICKS / scale)
			);
			const maxTicks = Math.max(minTicks + 1, Math.round(KAMIKAZE_INTERVAL_MAX_TICKS / scale));
			world.nextKamikazeTick = world.tick + rngInt(world.rng, minTicks, maxTicks);
			if (events) events.push({ kind: EngineEventKind.KamikazeSpawned });
		}
		return;
	}

	if (world.tick < world.nextKamikazeTick) return;

	const edgeIndex = rngInt(world.rng, 0, 3);
	const edge: KamikazeEdge =
		edgeIndex === 0 ? 'top' : edgeIndex === 1 ? 'bottom' : edgeIndex === 2 ? 'left' : 'right';

	const coord = kamikazeCoordForEdge(world, edge);
	world.kamikazeWarning = {
		edge,
		coord,
		locked: false,
		lockTick: world.tick + KAMIKAZE_AIM_TICKS,
		spawnTick: world.tick + KAMIKAZE_AIM_TICKS + KAMIKAZE_LOCK_TICKS
	};
	if (events) events.push({ kind: EngineEventKind.KamikazeWarning, edge });
}

function stepRailgun(world: WorldState, events: EngineEvent[] | null): void {
	if (!railgunUnlocked(world.score)) return;
	if (world.railgunStartTick === null) {
		world.railgunStartTick = world.tick;
	}

	// Disparo dos raios que entram na fase ativa
	let shouldFireSound = false;
	for (const r of world.railguns) {
		if (world.tick === r.startTick + r.chargeTicks) {
			shouldFireSound = true;
		}
	}
	if (shouldFireSound) {
		if (events) events.push({ kind: EngineEventKind.RailgunFire });
	}

	// Limpa raios expirados
	let w = 0;
	for (let i = 0; i < world.railguns.length; i++) {
		const r = world.railguns[i];
		if (world.tick < r.startTick + r.chargeTicks + r.fireTicks) {
			world.railguns[w++] = r;
		}
	}
	world.railguns.length = w;

	if (world.tick < world.nextRailgunTick) return;

	if (world.railguns.length > 0 && !rngBool(world.rng, RAILGUN_OVERLAP_CHANCE)) {
		world.nextRailgunTick = world.tick + Math.max(1, Math.round(RAILGUN_INTERVAL_FLOOR_TICKS / 2));
		return;
	}

	const spawned = spawnRailgunGroup(world);
	if (spawned > 0) {
		if (events) events.push({ kind: EngineEventKind.RailgunCharge });
	}
	world.nextRailgunTick = world.tick + nextRailgunDelayTicks(world);
}
//spawn de chefes baseado na pontuação, apenas um chefe pode existir por vez
function stepBossTrigger(world: WorldState, events: EngineEvent[] | null): void {
	if (world.score < world.nextBossScore) return;
	if (world.enemies.some((e) => e.kind === EnemyKind.Boss)) return;

	const elapsedSec = world.tick / TICK_RATE;
	const fireCdMs = Math.max(
		BOSS_FIRE_CD_MS_MIN,
		BOSS_FIRE_CD_MS_BASE - Math.floor(elapsedSec * BOSS_FIRE_CD_SEC_SCALE)
	);
	const fireCdTicks = Math.max(1, Math.round(fireCdMs / (1000 / TICK_RATE)));
	const hp = 18 + Math.floor(world.nextBossScore / 450);

	world.enemies.push({
		id: world.nextId++,
		kind: EnemyKind.Boss,
		hitRadius: BOSS_R,
		bossVariant: world.bossCount % 4,
		x: BOSS_SPAWN_X,
		y: BOSS_SPAWN_Y,
		vx: 0,
		vy: BOSS_SPAWN_VY,
		hp,
		maxHp: hp,
		points: BOSS_POINTS,
		fireCdTicks,
		lastShotTick: 0
	});
	world.bossCount += 1;

	if (events) events.push({ kind: EngineEventKind.BossSpawned, hp });
}

function stepPassiveScore(world: WorldState): void {
	const elapsedSec = world.tick / TICK_RATE;
	const m = getGlobalDifficultyMultiplier(elapsedSec);
	const perSec = BASE_PASSIVE_SCORE * Math.max(1, m * 0.7);
	world.score += (perSec / TICK_RATE) * scoreMultiplier(world);
}

function stepCleanupOffscreen(world: WorldState): void {
	let w = 0;
	for (let i = 0; i < world.enemies.length; i++) {
		const e = world.enemies[i];
		const offscreenY =
			e.kind === EnemyKind.Fighter && e.fighterReturning
				? FIGHTER_RETURN_OFFSCREEN_Y
				: ENEMY_OFFSCREEN_Y;
		if (e.y <= offscreenY && e.x >= -ENEMY_OFFSCREEN_X && e.x <= WORLD_W + ENEMY_OFFSCREEN_X) {
			world.enemies[w++] = e;
		}
	}
	world.enemies.length = w;

	w = 0;
	for (let i = 0; i < world.playerBullets.length; i++) {
		const b = world.playerBullets[i];
		if (
			b.y < WORLD_H + BULLET_OFFSCREEN &&
			b.y > -BULLET_OFFSCREEN &&
			b.x > -BULLET_OFFSCREEN &&
			b.x < WORLD_W + BULLET_OFFSCREEN
		) {
			world.playerBullets[w++] = b;
		}
	}
	world.playerBullets.length = w;

	w = 0;
	for (let i = 0; i < world.enemyBullets.length; i++) {
		const b = world.enemyBullets[i];
		if (b.orbitAsteroidId !== undefined) {
			world.enemyBullets[w++] = b;
			continue;
		}
		if (
			b.y < WORLD_H + BULLET_OFFSCREEN &&
			b.y > -BULLET_OFFSCREEN &&
			b.x > -BULLET_OFFSCREEN &&
			b.x < WORLD_W + BULLET_OFFSCREEN
		) {
			world.enemyBullets[w++] = b;
		}
	}
	world.enemyBullets.length = w;

	w = 0;
	for (let i = 0; i < world.powerUps.length; i++) {
		const p = world.powerUps[i];
		if (p.y <= POWERUP_OFFSCREEN_Y) {
			world.powerUps[w++] = p;
		}
	}
	world.powerUps.length = w;
}

// Helpers de estado

/**
 * Applies `amount` damage to the player, consuming a shield charge if active.
 * Emits a {@link EngineEventKind.PlayerHit} event and handles game-over logic.
 */
function applyDamageToPlayer(
	world: WorldState,
	amount: number,
	events: EngineEvent[] | null
): void {
	world.player.lives -= amount;
	world.player.invincibleUntilTick = world.tick + HIT_INVINCIBILITY;

	if (events) events.push({ kind: EngineEventKind.PlayerHit, lives: world.player.lives });

	if (world.player.lives <= 0) {
		world.player.lives = 0;
		world.endReason = EndReason.Death;
		const ghostBonus = world.ghostKillCount * GHOST_BONUS_POINTS;
		if (ghostBonus > 0) world.score += ghostBonus;
		if (events) {
			events.push({
				kind: EngineEventKind.GameOver,
				reason: EndReason.Death,
				ghostBonus: ghostBonus || undefined
			});
		}
	}
}

/** Activates a collected power-up, updating the relevant player state fields. */
function applyPowerUp(world: WorldState, kind: PowerUpKind): void {
	const duration =
		kind === PowerUpKind.Shield
			? SHIELD_DURATION
			: kind === PowerUpKind.FiveShot
				? FIVE_SHOT_DURATION
				: kind === PowerUpKind.SpinShot
					? SPIN_SHOT_DURATION
					: POWERUP_DURATION;
	const until = world.tick + duration;
	if (kind === PowerUpKind.Shield) world.player.shieldUntilTick = until;
	else if (kind === PowerUpKind.TripleShot) {
		world.player.tripleShotUntilTick = until;
		world.player.fiveShotUntilTick = 0;
		world.player.spinShotUntilTick = 0;
	} else if (kind === PowerUpKind.FiveShot) {
		world.player.fiveShotUntilTick = until;
		world.player.tripleShotUntilTick = 0;
		world.player.spinShotUntilTick = 0;
	} else if (kind === PowerUpKind.SpinShot) {
		world.player.spinShotUntilTick = until;
		world.player.spinAngle = -Math.PI / 2;
		world.player.tripleShotUntilTick = 0;
		world.player.fiveShotUntilTick = 0;
	} else world.player.tripleScoreUntilTick = until;
}

/**
 * Rolls for a power-up drop when `enemy` is destroyed.
 * Drop chance and the set of eligible power-ups depend on enemy kind and current score.
 */
function trySpawnPowerUp(world: WorldState, enemy: EnemyState): void {
	const chance =
		enemy.kind === EnemyKind.GoldenAsteroid
			? GOLDEN_ASTEROID_DROP_CHANCE
			: enemy.kind === EnemyKind.Asteroid
				? ASTEROID_DROP_CHANCE
				: FIGHTER_DROP_CHANCE;
	if (!rngBool(world.rng, chance)) return;

	const roll = rngFloat(world.rng);
	let kind: PowerUpKind =
		roll < 0.2
			? PowerUpKind.Shield
			: roll < 0.4
				? PowerUpKind.TripleShot
				: roll < 0.6
					? PowerUpKind.TripleScore
					: roll < 0.8
						? PowerUpKind.FiveShot
						: PowerUpKind.SpinShot;
	if (!powerUpUnlocked(kind, world.score)) {
		kind = PowerUpKind.TripleScore;
	}

	world.powerUps.push({
		id: world.nextId++,
		kind,
		x: enemy.x,
		y: enemy.y,
		vy: POWERUP_VY
	});
}

// Construção do frame

/**
 * Builds an immutable {@link EngineFrame} snapshot from the current world state.
 * Uses a WeakMap scratch buffer to avoid per-tick allocations.
 */
function buildFrame(world: WorldState, scratch: StepScratch): EngineFrame {
	const frame = scratch.frame;
	const events = scratch.events;

	frame.tick = world.tick;
	frame.backgroundTheme = world.backgroundTheme;
	frame.blackHole =
		world.blackHolePhase === 'triggered'
			? {
					active: true,
					progress: Math.min(1, world.blackHoleTicks / BLACK_HOLE_DURATION_TICKS),
					complete: false
				}
			: world.blackHolePhase === 'swap'
				? {
						active: false,
						progress: 1,
						complete: true
					}
				: undefined;
	frame.score = world.score;
	frame.nextBossScore = world.nextBossScore;
	frame.ghostKillCount = world.ghostKillCount;
	frame.kamikazeWarning = world.kamikazeWarning ? { ...world.kamikazeWarning } : null;
	frame.events = events;
	frame.endReason = world.endReason;
	frame.radii = { player: PLAYER_R, bullet: EBULLET_R, powerUp: POWERUP_R };

	const player = frame.player;
	player.x = world.player.x;
	player.y = world.player.y;
	player.lives = world.player.lives;
	player.shieldActive = world.player.shieldUntilTick > world.tick;
	player.shieldBlink =
		world.player.shieldUntilTick > world.tick &&
		world.player.shieldUntilTick - world.tick <= TICK_RATE;
	player.debugInvincible = world.debugInvincible;
	player.invincible = world.player.invincibleUntilTick > world.tick;
	player.tripleShotActive = world.player.tripleShotUntilTick > world.tick;
	player.fiveShotActive = world.player.fiveShotUntilTick > world.tick;
	player.tripleScoreActive = world.player.tripleScoreUntilTick > world.tick;
	player.spinShotActive = world.player.spinShotUntilTick > world.tick;
	player.spinAngle = world.player.spinAngle;

	let i = 0;
	const enemies = frame.enemies;
	for (const e of world.enemies) {
		let out = enemies[i];
		if (!out) {
			out = {
				id: 0,
				kind: EnemyKind.Fighter,
				x: 0,
				y: 0,
				vx: 0,
				vy: 0,
				hp: 0,
				maxHp: 0,
				hitRadius: FIGHTER_R
			};
			enemies[i] = out;
		}
		out.id = e.id;
		out.kind = e.kind;
		out.bossVariant = e.bossVariant;
		out.x = e.x;
		out.y = e.y;
		out.vx = e.vx;
		out.vy = e.vy;
		out.hp = e.hp;
		out.maxHp = e.maxHp;
		out.hitRadius = enemyHitRadius(e);
		const warning =
			e.fastShotTick !== undefined &&
			world.tick >= e.fastShotTick - ENEMY_FAST_BULLET_WARNING_TICKS;
		out.warning = warning ? true : undefined;
		i++;
	}
	enemies.length = i;

	i = 0;
	const playerBullets = frame.playerBullets;
	for (const b of world.playerBullets) {
		let out = playerBullets[i];
		if (!out) {
			out = { id: 0, x: 0, y: 0, vx: 0, vy: 0 };
			playerBullets[i] = out;
		}
		out.id = b.id;
		out.x = b.x;
		out.y = b.y;
		out.vx = b.vx;
		out.vy = b.vy;
		i++;
	}
	playerBullets.length = i;

	i = 0;
	const enemyBullets = frame.enemyBullets;
	for (const b of world.enemyBullets) {
		let out = enemyBullets[i];
		if (!out) {
			out = { id: 0, x: 0, y: 0, vx: 0, vy: 0 };
			enemyBullets[i] = out;
		}
		out.id = b.id;
		out.x = b.x;
		out.y = b.y;
		out.vx = b.vx;
		out.vy = b.vy;
		out.fast = b.fast ? true : undefined;
		i++;
	}
	enemyBullets.length = i;

	i = 0;
	const powerUps = frame.powerUps;
	for (const p of world.powerUps) {
		let out = powerUps[i];
		if (!out) {
			out = { id: 0, kind: PowerUpKind.Shield, x: 0, y: 0 };
			powerUps[i] = out;
		}
		out.id = p.id;
		out.kind = p.kind;
		out.x = p.x;
		out.y = p.y;
		i++;
	}
	powerUps.length = i;

	i = 0;
	const railguns = frame.railguns;
	for (const r of world.railguns) {
		const age = world.tick - r.startTick;
		if (age < 0 || age >= r.chargeTicks + r.fireTicks) continue;
		let out = railguns[i];
		if (!out) {
			out = { id: 0, x1: 0, y1: 0, x2: 0, y2: 0, phase: 'charge' };
			railguns[i] = out;
		}
		out.id = r.id;
		out.x1 = r.x1;
		out.y1 = r.y1;
		out.x2 = r.x2;
		out.y2 = r.y2;
		out.phase = age < r.chargeTicks ? 'charge' : 'fire';
		i++;
	}
	railguns.length = i;

	return frame;
}

function advanceWorld(world: WorldState, buttons: number, scratch: StepScratch): void {
	const events = scratch.emitEvents ? scratch.events : null;
	if (events) events.length = 0;

	// Partida já encerrada — retorna frame estático sem avançar
	if (world.endReason !== EndReason.Running) {
		return;
	}

	if (world.blackHolePhase === 'triggered') {
		stepBlackHoleTransition(world);
		world.tick++;
		return;
	}

	if (world.blackHolePhase === 'swap') {
		world.blackHolePhase = 'done';
		world.tick++;
		return;
	}

	stepPlayerMovement(world, buttons);
	if (world.player.spinShotUntilTick > world.tick) {
		world.player.spinAngle += SPIN_SHOT_ANGULAR_SPEED;
	}
	stepPlayerFire(world, events);
	stepMoveEntities(world, scratch);
	stepGravityField(world, scratch);
	stepCollisions(world, events, scratch);

	if (world.endReason === EndReason.Running) {
		stepEnemyFire(world, events);
		stepEnemySpawn(world);
		stepKamikaze(world, events);
		stepRailgun(world, events);
		stepBossTrigger(world, events);
		stepPassiveScore(world);
		if (startBlackHoleTransition(world)) {
			world.tick++;
			return;
		}
		stepCleanupOffscreen(world);

		if (world.pendingDestroyerSpawnTicks > 0) {
			world.pendingDestroyerSpawnTicks -= 1;
			if (world.pendingDestroyerSpawnTicks <= 0) {
				world.pendingDestroyerSpawnTicks = 0;
				if (
					world.score >= BLACK_HOLE_TRIGGER_SCORE ||
					world.destroyerSummonedBeforeSwap < MAX_DESTROYER_BEFORE_SCENE_SWAP
				) {
					spawnDestroyer(world, events);
				}
			}
		}
	}

	// Incrementa tick ao final — tick representa o estado APÓS este step
	world.tick++;

	if (world.endReason === EndReason.Running && world.tick >= MAX_TICKS) {
		world.endReason = EndReason.Timeout;
		const ghostBonus = world.ghostKillCount * GHOST_BONUS_POINTS;
		if (ghostBonus > 0) world.score += ghostBonus;
		if (events) {
			events.push({
				kind: EngineEventKind.GameOver,
				reason: EndReason.Timeout,
				ghostBonus: ghostBonus || undefined
			});
		}
	}
}

// API principal

/**
 * Advances the simulation by exactly one tick without building a render frame.
 *
 * Server-side batch simulations use this to avoid copying every entity into an
 * EngineFrame on every tick. The gameplay mutation path is the same as step().
 */
export function stepWorld(world: WorldState, buttons: number): void {
	const scratch = getScratch(world);
	scratch.emitEvents = false;
	advanceWorld(world, buttons, scratch);
}

/**
 * Avança o mundo por exatamente um tick.
 * Muta world in-place. Retorna o EngineFrame do tick resultante.
 *
 * @param world  - estado mutável da partida
 * @param buttons - bitmask InputBits com os botões pressionados NESTE tick
 */
/**
 * Advances the simulation by exactly one tick.
 *
 * Mutates `world` in-place for efficiency. Clone the state before calling
 * if you need a snapshot (see `snapshotWorld` in world.ts).
 *
 * @param world   - current mutable world state.
 * @param buttons - bitmask of held buttons for this tick (see {@link InputBits}).
 * @returns       the rendered {@link EngineFrame} for this tick.
 */
export function step(world: WorldState, buttons: number): EngineFrame {
	const scratch = getScratch(world);
	scratch.emitEvents = true;
	advanceWorld(world, buttons, scratch);

	return buildFrame(world, scratch);
}
