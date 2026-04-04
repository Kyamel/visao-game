import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { EnemyKind } from '$lib/engine/v-1.0.0/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class KamikazeRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Kamikaze;
  protected depth = 8;
  protected scale = 1.05;

  protected getTexture(_enemy: EnemyFrame, _tick: number): string {
    return 'kamikaze';
  }

  protected applyTransforms(img: Phaser.GameObjects.Image, enemy: EnemyFrame, tick: number) {
    super.applyTransforms(img, enemy, tick);
    const angle = Math.atan2(enemy.vy ?? 0, enemy.vx ?? 0) + Math.PI / 2;
    if (Number.isFinite(angle)) img.setRotation(angle);
  }
}
