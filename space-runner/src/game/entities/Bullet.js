import Phaser from 'phaser';
export class Bullet extends Phaser.Physics.Arcade.Image {
    constructor(scene, texture) {
        super(scene, -100, -100, texture);
        Object.defineProperty(this, "damage", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 1
        });
        Object.defineProperty(this, "fromEnemy", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setActive(false);
        this.setVisible(false);
        this.body.enable = false;
    }
    fire(x, y, velocityX, velocityY, fromEnemy, damage = 1) {
        this.fromEnemy = fromEnemy;
        this.damage = damage;
        this.enableBody(true, x, y, true, true);
        this.setActive(true);
        this.setVisible(true);
        this.setVelocity(velocityX, velocityY);
    }
    preUpdate() {
        const body = this.body;
        if (!body.enable)
            return;
        const outOfBounds = this.y < -40 || this.y > this.scene.scale.height + 40 || this.x < -40 || this.x > this.scene.scale.width + 40;
        if (outOfBounds) {
            this.disableBody(true, true);
        }
    }
    despawn() {
        this.disableBody(true, true);
    }
}
