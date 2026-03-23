import Phaser from 'phaser';
import type { PowerUpType } from '../types';

export class PowerUp extends Phaser.Physics.Arcade.Sprite {
  public powerType: PowerUpType = 'shield';

  constructor(scene: Phaser.Scene) {
    super(scene, -100, -100, 'powerupShield');

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setActive(false);
    this.setVisible(false);
    this.body!.enable = false;
  }

  spawn(x: number, y: number, powerType: PowerUpType, velocityY: number) {
    this.powerType = powerType;
    const textureKey =
      powerType === 'shield'
        ? 'powerupShield'
        : powerType === 'double_fire'
          ? 'powerupDoubleFire'
          : 'powerupDoubleScore';

    this.setTexture(textureKey);
    this.enableBody(true, x, y, true, true);
    this.setVelocity(0, velocityY);
    this.setAngularVelocity(80);
    this.setActive(true);
    this.setVisible(true);
  }

  despawn() {
    this.disableBody(true, true);
    this.setAngularVelocity(0);
  }
}
