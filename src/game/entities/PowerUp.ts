import Phaser from 'phaser';
import { PowerUpKind } from '$lib/engine/types';

export class PowerUp extends Phaser.Physics.Arcade.Sprite {
  public powerType: PowerUpKind = PowerUpKind.Shield;

  constructor(scene: Phaser.Scene) {
    super(scene, -100, -100, 'powerupShield');

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setActive(false);
    this.setVisible(false);
    this.body!.enable = false;
  }

  spawn(x: number, y: number, powerType: PowerUpKind, velocityY: number) {
    this.powerType = powerType;
    const textureKey =
      powerType === PowerUpKind.Shield
        ? 'powerupShield'
        : powerType === PowerUpKind.DoubleFire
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
