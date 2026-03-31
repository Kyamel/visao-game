// $lib/game/rendering.ts
// Utilitários de renderização compartilhados entre GameScene e ReplayScene.

import type Phaser from 'phaser';
import { EnemyKind, PowerUpKind } from '$lib/engine/types';

export type SpritePool = Map<number, Phaser.GameObjects.Image>;

/**
 * Sincroniza um pool de imagens com uma lista de entidades da engine.
 * Cria sprites para IDs novos, oculta sprites de IDs que sumiram.
 */
export function syncPool<T extends { id: number; x: number; y: number }>(
  scene: Phaser.Scene,
  pool: SpritePool,
  entities: T[],
  texture: string | ((e: T) => string),
  depth: number
): void {
  const active = new Set<number>();

  for (const e of entities) {
    active.add(e.id);
    let img = pool.get(e.id);
    if (!img) {
      const key = typeof texture === 'function' ? texture(e) : texture;
      img = scene.add.image(e.x, e.y, key).setDepth(depth);
      pool.set(e.id, img);
    }
    img.setPosition(e.x, e.y).setVisible(true);
  }

  for (const [id, img] of pool) {
    if (!active.has(id)) img.setVisible(false);
  }
}

export function enemyTexture(enemy: { kind: EnemyKind; bossVariant?: number }): string {
  if (enemy.kind === EnemyKind.Boss) {
    const idx = (enemy.bossVariant ?? 0) % 4;
    return `boss${idx + 1}`;
  }
  if (enemy.kind === EnemyKind.Asteroid) return 'asteroid';
  return 'enemy';
}

export function powerUpTexture(kind: PowerUpKind): string {
  if (kind === PowerUpKind.Shield) return 'powerupShield';
  if (kind === PowerUpKind.DoubleFire) return 'powerupDoubleFire';
  return 'powerupDoubleScore';
}
