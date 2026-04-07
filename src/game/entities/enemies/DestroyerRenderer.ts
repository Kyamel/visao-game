import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';
import { TextureKey } from '../../enums';

type EnemyFrame = EngineFrame['enemies'][number];

export class DestroyerRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Destroyer;
  protected depth = 8;
  protected scale = 2.6;

  protected getTexture(_: EnemyFrame, tick: number): string {
    const frameIndex = Math.floor(tick / 4) % 10;
    const frames: TextureKey[] = [
      TextureKey.GhostSpecial1,
      TextureKey.GhostSpecial2,
      TextureKey.GhostSpecial3,
      TextureKey.GhostSpecial4,
      TextureKey.GhostSpecial5,
      TextureKey.GhostSpecial6,
      TextureKey.GhostSpecial7,
      TextureKey.GhostSpecial8,
      TextureKey.GhostSpecial9,
      TextureKey.GhostSpecial10
    ];
    return frames[frameIndex];
  }

  protected applyTransforms(img: Phaser.GameObjects.Image, enemy: EnemyFrame, tick: number) {
    img.setScale(this.scale);
    img.clearTint();
  }
}
