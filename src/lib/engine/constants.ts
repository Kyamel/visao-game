// Current canonical engine constants.
// Versioned engines can re-export these if they share the same public contract.

export const ENGINE_VERSION = '1.0.0';
export const TICK_RATE = 60;

export const FEEL_SCALE = 2.0;
const scaleMs = (v: number) => Math.max(1, Math.round(v / FEEL_SCALE));
const scaleTicks = (v: number) => Math.max(1, Math.round(v / FEEL_SCALE));

export const WORLD_W = 720;
export const WORLD_H = 1280;

export const PLAYER_START_X = WORLD_W * 0.5;
export const PLAYER_START_Y = WORLD_H - 120;
export const PLAYER_SPEED = 150 * FEEL_SCALE;
export const PLAYER_LIVES = 3;
export const PLAYER_R = 26;
export const PLAYER_FIRE_CD = scaleTicks(24);

export const PLAYER_BULLET_VY = -(260 * FEEL_SCALE) / TICK_RATE;
export const PLAYER_BULLET_OFFSET_Y = 28;
export const PLAYER_DOUBLE_FIRE_OFFSET_X = 12;

export const FIGHTER_R = 16;
export const ASTEROID_R = 20;
export const ASTEROID_HP = 4;
export const BOSS_R = 36;
export const KAMIKAZE_R = 10;

export const EBULLET_R = 6;
export const FIGHTER_BULLET_SPEED = 120 * FEEL_SCALE;
export const BOSS_BULLET_SPEED = 145 * FEEL_SCALE;
export const ENEMY_BULLET_OFFSET_Y = 24;
export const ENEMY_FAST_BULLET_SPEED_MULT = 2;
export const ENEMY_FAST_BULLET_CHANCE_BASE = 0.04;
export const ENEMY_FAST_BULLET_CHANCE_M_SCALE = 0.02;
export const ENEMY_FAST_BULLET_CHANCE_MAX = 0.4;
export const ENEMY_FAST_BULLET_WARNING_TICKS = 24;

export const POWERUP_R = 16;
export const POWERUP_VY = (65 * FEEL_SCALE) / TICK_RATE;
export const POWERUP_DURATION = 600;
export const SHIELD_DURATION = 420;
export const FIVE_SHOT_DURATION = POWERUP_DURATION;
export const SPIN_SHOT_DURATION = POWERUP_DURATION;
export const SPIN_SHOT_FIRE_CD_MULT = 0.2;
export const SPIN_SHOT_ANGULAR_SPEED = (2 * Math.PI) / 30;

export const HIT_INVINCIBILITY = 120;

export const FIGHTER_POINTS = 80;
export const ASTEROID_POINTS = 320;
export const KAMIKAZE_POINTS = 720;
export const BOSS_POINTS = 900;
export const BOSS_BONUS = 700;
export const BOSS_SCORE_SCHEDULE = [4000, 20000, 36000];
export const BOSS_SCORE_STEP = 16000;

export function bossScoreForAppearance(index: number): number {
	if (index < BOSS_SCORE_SCHEDULE.length) return BOSS_SCORE_SCHEDULE[index];
	const last = BOSS_SCORE_SCHEDULE.length
		? BOSS_SCORE_SCHEDULE[BOSS_SCORE_SCHEDULE.length - 1]
		: 0;
	const extra = index - BOSS_SCORE_SCHEDULE.length + 1;
	return last + Math.max(0, extra) * BOSS_SCORE_STEP;
}

export const BASE_PASSIVE_SCORE = 8;

export const BOSS_SPAWN_X = WORLD_W * 0.5;
export const BOSS_SPAWN_Y = 120;
export const BOSS_SPAWN_VY = (15 * FEEL_SCALE) / TICK_RATE;
export const BOSS_MOVE_Y_MIN = BOSS_SPAWN_Y;
export const BOSS_MOVE_Y_MAX = WORLD_H * 0.5;
export const BOSS_MOVE_X_MIN = BOSS_R + 40;
export const BOSS_MOVE_X_MAX = WORLD_W - BOSS_R - 40;
export const BOSS_MOVE_X_SPEED = 60 * FEEL_SCALE;
export const BOSS_WANDER_SEG_TICKS = Math.round(TICK_RATE * 1.6);

export const GHOST_PROB_BASE = 0.33;
export const GHOST_PROB_M_SCALE = 0.31;
export const GHOST_PROB_MAX = 0.33;
// export const GHOST_PROB_BASE = 0.03;
// export const GHOST_PROB_M_SCALE = 0.01;
// export const GHOST_PROB_MAX = 0.3;
export const GHOST_R = 14;
export const GHOST_ORBIT_RADIUS = 120;
export const GHOST_ORBIT_SPEED = 0.06;
export const GHOST_HP = 1;
export const GHOST_POINTS = 220;
export const GHOST_FOLLOW_DISTANCE = 140;
export const GHOST_FOLLOW_SPEED = 170 * FEEL_SCALE;
export const GHOST_TURN_SMOOTH = 0.12;

export const KAMIKAZE_AIM_TICKS = Math.round(TICK_RATE * 1.5);
export const KAMIKAZE_LOCK_TICKS = Math.round(TICK_RATE * 0.5);
export const KAMIKAZE_SPEED = 700 * FEEL_SCALE;
export const KAMIKAZE_OFFSCREEN = 60;
export const KAMIKAZE_WARNING_MARGIN = 24;
export const KAMIKAZE_INTERVAL_MIN_TICKS = Math.round(TICK_RATE * 4);
export const KAMIKAZE_INTERVAL_MAX_TICKS = Math.round(TICK_RATE * 7);
export const KAMIKAZE_INTERVAL_M_SCALE = 0.45;
export const KAMIKAZE_INTERVAL_FLOOR_TICKS = Math.round(TICK_RATE * 1.8);

export const RAILGUN_CHARGE_TICKS = Math.round(TICK_RATE * 1);
export const RAILGUN_FIRE_TICKS = Math.round(TICK_RATE * 1);
export const RAILGUN_INTERVAL_MIN_TICKS = Math.round(TICK_RATE * 9);
export const RAILGUN_INTERVAL_MAX_TICKS = Math.round(TICK_RATE * 14);
export const RAILGUN_INTERVAL_M_SCALE = 0.25;
export const RAILGUN_INTERVAL_FLOOR_TICKS = Math.round(TICK_RATE * 2.5);
export const RAILGUN_TRIPLE_CHANCE_BASE = 0.12;
export const RAILGUN_TRIPLE_CHANCE_M_SCALE = 0.06;
export const RAILGUN_TRIPLE_CHANCE_MAX = 0.38;
export const RAILGUN_OVERLAP_CHANCE = 0.18;
export const RAILGUN_HIT_RADIUS = 8;

export const SPAWN_INTERVAL_MS_MIN = scaleMs(600);
export const SPAWN_INTERVAL_MS_BASE = scaleMs(2200);
export const SPAWN_INTERVAL_M_SCALE = scaleMs(200);
export const ENEMY_SPEED_BASE = 85 * FEEL_SCALE;
export const ENEMY_SPEED_M_SCALE = 11 * FEEL_SCALE;
export const ENEMY_SPEED_MAX = 320 * FEEL_SCALE;
export const ENEMY_DRIFT_MAX = 30 * FEEL_SCALE;
export const ASTEROID_PROB_BASE = 0.12;
export const ASTEROID_PROB_M_SCALE = 0.05;
export const ASTEROID_PROB_MAX = 0.45;
export const GOLDEN_ASTEROID_PROB_BASE = 0.02;
export const GOLDEN_ASTEROID_PROB_M_SCALE = 0.003;
export const GOLDEN_ASTEROID_PROB_MAX = 0.1;
export const ENEMY_FIRE_CD_MS_MIN = scaleMs(6000);
export const ENEMY_FIRE_CD_MS_BASE = scaleMs(8000);
export const ENEMY_FIRE_CD_M_SCALE = scaleMs(260);

export const BOSS_FIRE_CD_MS_BASE = scaleMs(3000);
export const BOSS_FIRE_CD_MS_MIN = scaleMs(1500);
export const BOSS_FIRE_CD_SEC_SCALE = 8 / FEEL_SCALE;

export const FIGHTER_DROP_CHANCE = 0.1;
export const ASTEROID_DROP_CHANCE = 0.2;
export const GOLDEN_ASTEROID_DROP_CHANCE = 1.0;

export const GOLDEN_ASTEROID_R = ASTEROID_R;
export const GOLDEN_ASTEROID_HP = ASTEROID_HP;
export const GOLDEN_ASTEROID_POINTS = 640;

export const GOLDEN_ASTEROID_ORBIT_RADIUS = 48;
export const GOLDEN_ASTEROID_ORBIT_ANGULAR_SPEED = (2 * Math.PI) / 60;
export const GOLDEN_ASTEROID_ORBIT_COUNT = 3;

export const ASTEROID_GRAVITY_R = 100;
export const ASTEROID_GRAVITY_STRENGTH = 0.3;

export const ENEMY_OFFSCREEN_Y = WORLD_H + 80;
export const ENEMY_OFFSCREEN_X = 80;
export const BULLET_OFFSCREEN = 60;
export const POWERUP_OFFSCREEN_Y = WORLD_H + 60;

export const MAX_TICKS = TICK_RATE * 60 * 30;
