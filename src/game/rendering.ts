// $lib/game/rendering.ts
// Utilitários de renderização compartilhados entre GameScene e ReplayScene.

import type Phaser from 'phaser';
import { PowerUpKind } from '$lib/engine/types';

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
  depth: number,
  onSync?: (img: Phaser.GameObjects.Image, entity: T, textureKey: string) => void
): void {
  const active = new Set<number>();

  for (const e of entities) {
    active.add(e.id);
    let img = pool.get(e.id);
    const key = typeof texture === 'function' ? texture(e) : texture;
    if (!img) {
      img = scene.add.image(e.x, e.y, key).setDepth(depth);
      pool.set(e.id, img);
    }
    img.setTexture(key);
    img.setPosition(e.x, e.y).setVisible(true);
    onSync?.(img, e, key);
  }

  for (const [id, img] of pool) {
    if (!active.has(id)) img.setVisible(false);
  }
}

export function powerUpTexture(kind: PowerUpKind): string {
  if (kind === PowerUpKind.Shield) return 'powerupShield';
  if (kind === PowerUpKind.DoubleFire) return 'powerupDoubleFire';
  return 'powerupDoubleScore';
}
