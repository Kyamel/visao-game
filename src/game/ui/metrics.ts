import { GAME_HEIGHT, GAME_WIDTH } from '../config';

const BASE_GAME_WIDTH = 420;
const BASE_GAME_HEIGHT = 860;

export const UI_SCALE = Math.min(
  GAME_WIDTH / BASE_GAME_WIDTH,
  GAME_HEIGHT / BASE_GAME_HEIGHT
);

export function uiPx(value: number, min = 0, max = Number.POSITIVE_INFINITY): number {
  const scaled = Math.round(value * UI_SCALE);
  return Math.min(Math.max(scaled, min), max);
}

export function uiFont(value: number, min = 0, max = Number.POSITIVE_INFINITY): string {
  return `${uiPx(value, min, max)}px`;
}
