import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { EnemyKind } from '$lib/engine/v-1.0.0/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class GhostRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Ghost;
  protected depth = 8;
  protected scale = 1;

  protected getTexture(_enemy: EnemyFrame, tick: number): string {
    const frameIndex = Math.floor(tick / 10) % 4;
    return `ghost_${frameIndex}`;
  }
}
