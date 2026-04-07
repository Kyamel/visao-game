export * from '../v-1.1.0/constants';

// Destroyer

import { FEEL_SCALE, TICK_RATE, WORLD_H, WORLD_W } from '../v-1.1.0/constants';

const scaleMs = (v: number) => Math.max(1, Math.round(v / FEEL_SCALE));

export const DESTROYER_R = 220;
export const DESTROYER_HP = 32;
export const DESTROYER_POINTS = 1500;

/** Velocidade dos 5 tiros do Destroyer em px/s */
export const DESTROYER_BULLET_SPEED = 180 * FEEL_SCALE;

/** Cooldown de tiro — diminui com o tempo de jogo */
export const DESTROYER_FIRE_CD_MS_BASE = scaleMs(1200);
export const DESTROYER_FIRE_CD_MS_MIN  = scaleMs(500);
export const DESTROYER_FIRE_CD_SEC_SCALE = 6 / FEEL_SCALE;

export const DESTROYER_SPAWN_X  = WORLD_W * 0.5;
export const DESTROYER_SPAWN_Y  = WORLD_H * 0.5;
export const DESTROYER_SPAWN_VY = (20 * FEEL_SCALE) / TICK_RATE;
export const DESTROYER_GHOST_KILLS_REQUIRED = 3;
export const DESTROYER_PREP_DELAY_TICKS = TICK_RATE;

/** Limites de movimento — terceiro superior da tela */
export const DESTROYER_MOVE_Y_MIN = 80;
export const DESTROYER_MOVE_Y_MAX = 440;
export const DESTROYER_MOVE_X_MIN = DESTROYER_R + 40;
export const DESTROYER_MOVE_X_MAX = WORLD_W - DESTROYER_R - 40;

/** Velocidade horizontal — mais rápido que o boss */
export const DESTROYER_MOVE_X_SPEED = 110 * FEEL_SCALE;

/** Segmento de movimento mais curto = movimento mais caótico */
export const DESTROYER_WANDER_SEG_TICKS = Math.round(TICK_RATE * 0.9);

/** Pontos de bônus por ghost acumulado no HUD ao fim da partida */
export const GHOST_BONUS_POINTS = 10_000;
/** Multiplicador da chance de spawn de inimigos especiais (ghost). */
export const SPECIAL_ENEMY_SPAWN_CHANCE_MULT = 1;
/** Teto absoluto de chance de spawn de inimigo especial (10%). */
export const SPECIAL_ENEMY_MAX_SPAWN_CHANCE = 0.10;
/** Máximo de especiais que podem nascer antes da troca de cenário. */
export const MAX_SPECIAL_ENEMIES_BEFORE_SCENE_SWAP = 2;
/** Máximo de invocações de Destroyer antes da troca de cenário. */
export const MAX_DESTROYER_BEFORE_SCENE_SWAP = 1;
export const BLACK_HOLE_TRIGGER_SCORE = 40000;
export const BLACK_HOLE_DURATION_TICKS = Math.round(TICK_RATE * 1.35);
