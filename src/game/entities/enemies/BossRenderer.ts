import Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { EnemyKind } from '$lib/engine/v-1.0.0/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class BossRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Boss;
  protected depth = 8;
  protected scale = 1;
  private lastTick = 0;
  private turnSpeed = 0.08; // rad por tick (delay ao mirar)
  private rotationOffset = -Math.PI / 2; // ajuste para alinhar a arte ao vetor

  protected getTexture(enemy: EnemyFrame, _tick: number): string {
    const variant = (enemy.bossVariant ?? 0) % 4;
    return `boss${variant + 1}`;
  }

  syncWithAim(
    scene: Phaser.Scene,
    enemies: EnemyFrame[],
    tick: number,
    playerX: number,
    playerY: number
  ) {
    super.sync(scene, enemies, tick);

    const dt = Math.max(1, tick - this.lastTick);
    const maxDelta = this.turnSpeed * dt;
    for (const enemy of enemies) {
      if (enemy.kind !== this.kind) continue;
      const img = this.pool.get(enemy.id);
      if (!img) continue;
      const target =
        Phaser.Math.Angle.Between(enemy.x, enemy.y, playerX, playerY) + this.rotationOffset;
      img.rotation = Phaser.Math.Angle.RotateTo(img.rotation, target, maxDelta);
    }
    this.lastTick = tick;
  }
}
