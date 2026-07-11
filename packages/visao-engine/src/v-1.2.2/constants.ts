export * from '../v-1.2.0/constants';

import { FEEL_SCALE, WORLD_H } from '../v-1.0.0/constants';

export const DESTROYER_R = 120;
export const DESTROYER_MOVE_X_MIN = 220 + 40;
export const DESTROYER_MOVE_X_MAX = 720 - 220 - 40;

// Ghosts: começam raros e crescem com a dificuldade ate dividir o
// ramo regular em 50% fighter / 50% ghost.
export const GHOST_PROB_BASE = 0.08;
export const GHOST_PROB_M_SCALE = 0.04;
export const GHOST_PROB_MAX = 0.5;

//  Velocidade máxima de inimigos
// Mantem o ajuste de 1.2.1: o teto anterior foi elevado demais e acima de ~120k os inimigos
// atravessam a tela antes de realmente pressionar o jogador.
export const ENEMY_SPEED_MAX = 320 * FEEL_SCALE;

// Fighters de endgame: depois de passar pelo jogador, fazem uma curva
// de retorno por trás do jogador e sobem de novo para o topo.
export const FIGHTER_RETURN_SCORE = 100_000;
export const FIGHTER_RETURN_TRIGGER_OFFSET = 120;
export const FIGHTER_RETURN_BEHIND_OFFSET = 72;
export const FIGHTER_RETURN_SIDE_OFFSET = 120;
export const FIGHTER_RETURN_EXIT_SIDE_OFFSET = 150;
export const FIGHTER_RETURN_ASCEND_TOP_Y = -60;
export const FIGHTER_RETURN_WAYPOINT_RADIUS = 28;
export const FIGHTER_RETURN_TURN_BLEND = 0.12;
export const FIGHTER_RETURN_MIN_SPEED = 180 * FEEL_SCALE;
export const FIGHTER_RETURN_MAX_SPEED = 250 * FEEL_SCALE;
export const FIGHTER_RETURN_OFFSCREEN_Y = WORLD_H + 220;
