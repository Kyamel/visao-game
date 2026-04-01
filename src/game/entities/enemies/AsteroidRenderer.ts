import type { EngineFrame } from '$lib/engine/types';
import { EnemyKind } from '$lib/engine/types';
import { BaseEnemyRenderer } from './BaseEnemyRenderer';

type EnemyFrame = EngineFrame['enemies'][number];

export class AsteroidRenderer extends BaseEnemyRenderer {
  protected kind = EnemyKind.Asteroid;
  protected depth = 8;
  protected scale = 1;

  protected getTexture(_: EnemyFrame): string {
    return 'asteroid';
  }
}
