import Phaser from 'phaser';
export class Enemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, texture) {
        super(scene, -100, -100, texture);
        Object.defineProperty(this, "hp", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 1
        });
        Object.defineProperty(this, "kind", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 'fighter'
        });
        Object.defineProperty(this, "points", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 80
        });
        Object.defineProperty(this, "fireCooldownMs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 1600
        });
        Object.defineProperty(this, "lastShotAt", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "collisionDamage", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 1
        });
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setActive(false);
        this.setVisible(false);
        this.body.enable = false;
    }
    spawn(x, y, texture, kind, hp, points, velocityX, velocityY) {
        this.setTexture(texture);
        this.kind = kind;
        this.hp = hp;
        this.points = points;
        this.lastShotAt = 0;
        this.collisionDamage = kind === 'boss' ? 2 : 1;
        this.enableBody(true, x, y, true, true);
        this.setVelocity(velocityX, velocityY);
        this.setActive(true);
        this.setVisible(true);
        if (kind === 'boss') {
            this.setScale(1.25);
            this.setSize(this.width * 0.8, this.height * 0.8);
        }
        else {
            this.setScale(1);
            this.setSize(this.width * 0.72, this.height * 0.72);
        }
    }
    canShoot(time) {
        return this.kind !== 'asteroid' && time >= this.lastShotAt + this.fireCooldownMs;
    }
    registerShot(time) {
        this.lastShotAt = time;
    }
    receiveDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.disableBody(true, true);
            return true;
        }
        return false;
    }
}
