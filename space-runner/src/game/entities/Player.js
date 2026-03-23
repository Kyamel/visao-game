import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, PLAYER_MAX_LIVES } from '../config';
export class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene) {
        super(scene, GAME_WIDTH * 0.5, GAME_HEIGHT - 120, 'player');
        Object.defineProperty(this, "speed", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 300
        });
        Object.defineProperty(this, "fireCooldownMs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 200
        });
        Object.defineProperty(this, "lastShotAt", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "lives", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: PLAYER_MAX_LIVES
        });
        Object.defineProperty(this, "shieldUntil", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "doubleFireUntil", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "doubleScoreUntil", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setCollideWorldBounds(true);
        this.setDepth(10);
        this.setCircle(26, 6, 2);
    }
    update(cursors, time) {
        let vx = 0;
        let vy = 0;
        if (cursors.left.isDown)
            vx -= 1;
        if (cursors.right.isDown)
            vx += 1;
        if (cursors.up.isDown)
            vy -= 1;
        if (cursors.down.isDown)
            vy += 1;
        if (vx !== 0 || vy !== 0) {
            const normalizer = Math.hypot(vx, vy);
            vx /= normalizer;
            vy /= normalizer;
        }
        this.setVelocity(vx * this.speed, vy * this.speed);
        if (this.isShieldActive(time)) {
            this.setTint(0xb2f96f);
        }
        else {
            this.clearTint();
        }
    }
    canShoot(time) {
        return time >= this.lastShotAt + this.fireCooldownMs;
    }
    registerShot(time) {
        this.lastShotAt = time;
    }
    isShieldActive(time) {
        return time < this.shieldUntil;
    }
    isDoubleFireActive(time) {
        return time < this.doubleFireUntil;
    }
    isDoubleScoreActive(time) {
        return time < this.doubleScoreUntil;
    }
    resetRunState() {
        this.lives = PLAYER_MAX_LIVES;
        this.shieldUntil = 0;
        this.doubleFireUntil = 0;
        this.doubleScoreUntil = 0;
        this.lastShotAt = 0;
        this.setPosition(GAME_WIDTH * 0.5, GAME_HEIGHT - 120);
        this.setVelocity(0, 0);
        this.clearTint();
    }
}
