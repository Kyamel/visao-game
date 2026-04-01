import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { syncPool, type SpritePool } from '../../rendering/syncPool';

type EnemyFrame = EngineFrame['enemies'][number];

export abstract class BaseEnemyRenderer {
  protected pool: SpritePool = new Map();
  protected abstract kind: EnemyKind;
  protected abstract depth: number;
  protected abstract scale: number;

  protected abstract getTexture(enemy: EnemyFrame, tick: number): string;

  sync(scene: Phaser.Scene, enemies: EnemyFrame[], tick: number) {
    const filtered = enemies.filter((enemy) => enemy.kind === this.kind);
    syncPool(
      scene,
      this.pool,
      filtered,
      (enemy) => this.getTexture(enemy, tick),
      this.depth,
      (img) => {
        img.setScale(this.scale);
      }
    );
  }
}
