export * from '../v-1.2.0/constants';

import { FEEL_SCALE } from '../v-1.0.0/constants';

export const DESTROYER_R = 120;
export const DESTROYER_MOVE_X_MIN = 220 + 40;
export const DESTROYER_MOVE_X_MAX = 720 - 220 - 40;

//  Velocidade máxima de inimigos
// Após ~120k score as entidades passam rápido demais pela tela,
// tornando o jogo paradoxalmente mais fácil. Cap suave na velocidade.
export const ENEMY_SPEED_MAX = 500 * FEEL_SCALE;
