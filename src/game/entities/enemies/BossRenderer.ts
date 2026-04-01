import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class BossRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Boss;
  protected depth = 8;
  protected scale = 1;

  protected getTexture(enemy: EnemyFrame): string {
    const variant = (enemy.bossVariant ?? 0) % 4;
    return `boss${variant + 1}`;
  }
}
