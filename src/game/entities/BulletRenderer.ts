import type Phaser from 'phaser';
import { syncPool, type SpritePool } from '../rendering/syncPool';

type BulletFrame = { id: number; x: number; y: number; vx?: number; vy?: number };

type BulletRendererOptions = {
  texture: string;
  depth: number;
  scale: number;
  rotateToMovement: boolean;
  rotationOffset: number;
};

const DEFAULT_OPTIONS: Omit<BulletRendererOptions, 'texture'> = {
  depth: 7,
  scale: 1,
  rotateToMovement: false,
  rotationOffset: Math.PI / 2
};

export class BulletRenderer {
  private pool: SpritePool = new Map();
  private lastPos = new Map<number, { x: number; y: number }>();
  private options: BulletRendererOptions;

  constructor(options: Partial<BulletRendererOptions> & { texture: string }) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  sync(scene: Phaser.Scene, bullets: BulletFrame[]) {
    syncPool(
      scene,
      this.pool,
      bullets,
      this.options.texture,
      this.options.depth,
      (img, bullet) => {
        img.setScale(this.options.scale);
        if (this.options.rotateToMovement) {
          let dx = bullet.vx ?? 0;
          let dy = bullet.vy ?? 0;

          if (dx === 0 && dy === 0) {
            const prev = this.lastPos.get(bullet.id);
            if (prev) {
              dx = bullet.x - prev.x;
              dy = bullet.y - prev.y;
            }
          }

          if (dx !== 0 || dy !== 0) {
            img.setRotation(Math.atan2(dy, dx) + this.options.rotationOffset);
          }
        }
        this.lastPos.set(bullet.id, { x: bullet.x, y: bullet.y });
      }
    );

    for (const [id, img] of this.pool) {
      if (!img.visible) this.lastPos.delete(id);
    }
  }
}
