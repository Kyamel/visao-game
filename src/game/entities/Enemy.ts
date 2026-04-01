import Phaser from 'phaser';
import { EnemyKind } from '$lib/engine/types';

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  public hp = 1;
  public kind: EnemyKind = EnemyKind.Fighter;
  public points = 80;
  public fireCooldownMs = 1600;
  public lastShotAt = 0;
  public collisionDamage = 1;

  constructor(scene: Phaser.Scene, texture: string) {
    super(scene, -100, -100, texture);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setActive(false);
    this.setVisible(false);
    this.body!.enable = false;
  }

  spawn(x: number, y: number, texture: string, kind: EnemyKind, hp: number, points: number, velocityX: number, velocityY: number) {
    this.setTexture(texture);
    this.kind = kind;
    this.hp = hp;
    this.points = points;
    this.lastShotAt = 0;
    this.collisionDamage = kind === EnemyKind.Boss ? 2 : 1;
    this.enableBody(true, x, y, true, true);
    this.setVelocity(velocityX, velocityY);
    this.setActive(true);
    this.setVisible(true);

    if (kind === EnemyKind.Boss) {
      this.setScale(1.25);
      this.setSize(this.width * 0.8, this.height * 0.8);
    } else if (kind === EnemyKind.Asteroid) {
      // Meteoro: mantém escala atual
      this.setScale(0.5);
      this.setSize(this.width * 0.72, this.height * 0.72);
    } else {
      // Fighter (inimigo normal): reduz o sprite visual
      this.setScale(0.4);
      this.setSize(this.width * 0.72, this.height * 0.72);
    }
  }

  canShoot(time: number): boolean {
    return this.kind !== EnemyKind.Asteroid && time >= this.lastShotAt + this.fireCooldownMs;
  }

  registerShot(time: number) {
    this.lastShotAt = time;
  }

  receiveDamage(amount: number): boolean {
    this.hp -= amount;

    if (this.hp <= 0) {
      this.disableBody(true, true);
      return true;
    }

    return false;
  }
}
