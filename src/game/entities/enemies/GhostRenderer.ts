import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class GhostRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Ghost;
  protected depth = 8;
  protected scale = 1.3;

  protected getTexture(_enemy: EnemyFrame, tick: number): string {
    const frameIndex = Math.floor(tick / 10) % 4;
    return `ghost_${frameIndex}`;
  }
}
