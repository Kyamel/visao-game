import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

const RED_TINT = 0xff4444;

export class DestroyerRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Destroyer;
  protected depth = 9;
  protected scale = 1.5;

  protected getTexture(_: EnemyFrame, tick: number): string {
    const frameIndex = Math.floor(tick / 10) % 4;
    return `fighter_${frameIndex}`;
  }

  protected applyTransforms(img: Phaser.GameObjects.Image, enemy: EnemyFrame, tick: number) {
    img.setScale(this.scale);
    if (enemy.warning) {
      // Blink branco no aviso de fast bullet (não usado pelo Destroyer, mas por segurança)
      const blinkOn = Math.floor(tick / 4) % 2 === 0;
      img.setTint(blinkOn ? 0xff8888 : RED_TINT);
    } else {
      img.setTint(RED_TINT);
    }
  }
}
