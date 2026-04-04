import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { syncPool, type SpritePool } from '../rendering/syncPool';
import { PowerUpKind } from '$lib/engine/v-1.0.0/types';


type PowerUpFrame = EngineFrame['powerUps'][number];

type PowerUpRendererOptions = {
  depth: number;
  scale: number;
};

const DEFAULT_OPTIONS: PowerUpRendererOptions = {
  depth: 8,
  scale: 1
};

function powerUpTexture(kind: PowerUpKind): string {
  if (kind === PowerUpKind.Shield) return 'powerupShield';
  if (kind === PowerUpKind.TripleShot) return 'powerupTripleShot';
  if (kind === PowerUpKind.FiveShot) return 'powerupFiveShot';
  if (kind === PowerUpKind.SpinShot) return 'powerupTornado';
  return 'powerupTripleScore';
}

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
