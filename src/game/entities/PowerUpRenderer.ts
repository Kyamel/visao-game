import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/types';
import { powerUpTexture, syncPool, type SpritePool } from '../rendering';

type PowerUpFrame = EngineFrame['powerUps'][number];

type PowerUpRendererOptions = {
  depth: number;
  scale: number;
};

const DEFAULT_OPTIONS: PowerUpRendererOptions = {
  depth: 8,
  scale: 1
};

export class PowerUpRenderer {
  private pool: SpritePool = new Map();
  private options: PowerUpRendererOptions;

  constructor(options: Partial<PowerUpRendererOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  sync(scene: Phaser.Scene, powerUps: PowerUpFrame[]) {
    syncPool(
      scene,
      this.pool,
      powerUps,
      (powerUp) => powerUpTexture(powerUp.kind),
      this.options.depth,
      (img) => {
        img.setScale(this.options.scale);
      }
    );
  }
}
