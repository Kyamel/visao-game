import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class FighterRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Fighter;
  protected depth = 8;
  protected scale = 1.3;

  protected getTexture(_: EnemyFrame, tick: number): string {
    const frameIndex = Math.floor(tick / 12) % 4;
    return `fighter_${frameIndex}`;
  }
}
