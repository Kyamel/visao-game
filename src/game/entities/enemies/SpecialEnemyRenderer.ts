import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class SpecialEnemyRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.sEnemy;
  protected depth = 8;
  protected scale = 1;

  protected getTexture(_enemy: EnemyFrame, tick: number): string {
    const frameIndex = Math.floor(tick / 10) % 4;
    return `s_enemy_${frameIndex}`;
  }
}
