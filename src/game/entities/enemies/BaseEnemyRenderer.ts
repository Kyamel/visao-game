import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { EnemyKind } from '$lib/engine/v-1.0.0/types';
import { syncPool, type SpritePool } from '../../rendering/syncPool';

type EnemyFrame = EngineFrame['enemies'][number];

export abstract class BaseEnemyRenderer {
  protected pool: SpritePool = new Map();
  protected abstract kind: EnemyKind;
  protected abstract depth: number;
  protected abstract scale: number;

  protected abstract getTexture(enemy: EnemyFrame, tick: number): string;

  protected applyTransforms(img: Phaser.GameObjects.Image, enemy: EnemyFrame, tick: number) {
    img.setScale(this.scale);
    if (enemy.warning) {
      const blinkOn = Math.floor(tick / 4) % 2 === 0;
      if (blinkOn) {
        img.setTint(0xff3b3b);
      } else {
        img.clearTint();
      }
    } else {
      img.clearTint();
    }
  }

  sync(scene: Phaser.Scene, enemies: EnemyFrame[], tick: number) {
    const filtered = enemies.filter((enemy) => enemy.kind === this.kind);
    syncPool(
      scene,
      this.pool,
      filtered,
      (enemy) => this.getTexture(enemy, tick),
      this.depth,
      (img, enemy) => {
        this.applyTransforms(img, enemy, tick);
      }
    );
  }
}
