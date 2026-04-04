import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { EnemyKind } from '$lib/engine/v-1.0.0/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class GoldenAsteroidRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.GoldenAsteroid;
  protected depth = 8;
  protected scale = 1;

  protected getTexture(enemy: EnemyFrame): string {
    const maxHp = Math.max(1, enemy.maxHp);
    const stage = Math.min(3, Math.max(0, maxHp - enemy.hp));
    return `golden_asteroid_${stage}`;
  }
}
