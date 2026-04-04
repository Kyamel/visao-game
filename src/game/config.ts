// Re-exporta dimensões da engine para não ter duas fontes de verdade
export { WORLD_W as GAME_WIDTH, WORLD_H as GAME_HEIGHT } from '../lib/engine/v-1.0.0/constants';

// Configs de render (não fazem parte da engine determinística)
export const STARFIELD_SPEED = 84; // px/s (1.4 px/frame @ 60fps)
