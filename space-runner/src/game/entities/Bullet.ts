import Phaser from 'phaser';

export class Bullet extends Phaser.Physics.Arcade.Image {
  public damage = 1;
  public fromEnemy = false;

  constructor(scene: Phaser.Scene, texture: string) {
    super(scene, -100, -100, texture);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setActive(false);
    this.setVisible(false);
    this.body!.enable = false;
  }

  fire(x: number, y: number, velocityX: number, velocityY: number, fromEnemy: boolean, damage = 1) {
    this.fromEnemy = fromEnemy;
    this.damage = damage;
    this.enableBody(true, x, y, true, true);
    this.setActive(true);
    this.setVisible(true);
    this.setVelocity(velocityX, velocityY);
  }

  preUpdate() {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!body.enable) return;

    const outOfBounds =
      this.y < -40 || this.y > this.scene.scale.height + 40 || this.x < -40 || this.x > this.scene.scale.width + 40;

    if (outOfBounds) {
      this.disableBody(true, true);
    }
  }

  despawn() {
    this.disableBody(true, true);
  }
}
