import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, PLAYER_MAX_LIVES } from '../config';

export class Player extends Phaser.Physics.Arcade.Sprite {
  public speed = 300;
  public fireCooldownMs = 200;
  public lastShotAt = 0;
  public lives = PLAYER_MAX_LIVES;
  public shieldUntil = 0;
  public doubleFireUntil = 0;
  public doubleScoreUntil = 0;
  public invincibleUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, GAME_WIDTH * 0.5, GAME_HEIGHT - 120, 'player');

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setCollideWorldBounds(true);
    this.setDepth(10);
    this.setCircle(26, 6, 2);
  }

  update(cursors: Phaser.Types.Input.Keyboard.CursorKeys, time: number) {
    let vx = 0;
    let vy = 0;

    if (cursors.left.isDown) vx -= 1;
    if (cursors.right.isDown) vx += 1;
    if (cursors.up.isDown) vy -= 1;
    if (cursors.down.isDown) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const normalizer = Math.hypot(vx, vy);
      vx /= normalizer;
      vy /= normalizer;
    }

    this.setVelocity(vx * this.speed, vy * this.speed);

    if (this.isShieldActive(time)) {
      this.setAlpha(1);
      this.setTint(0xb2f96f);
    } else if (this.isInvincible(time)) {
      // Flash during invincibility — handled externally via timer
      this.clearTint();
    } else {
      this.setAlpha(1);
      this.clearTint();
    }
  }

  canShoot(time: number): boolean {
    return time >= this.lastShotAt + this.fireCooldownMs;
  }

  registerShot(time: number) {
    this.lastShotAt = time;
  }

  isShieldActive(time: number): boolean {
    return time < this.shieldUntil;
  }

  isInvincible(time: number): boolean {
    return time < this.invincibleUntil;
  }

  isDoubleFireActive(time: number): boolean {
    return time < this.doubleFireUntil;
  }

  isDoubleScoreActive(time: number): boolean {
    return time < this.doubleScoreUntil;
  }

  resetRunState() {
    this.lives = PLAYER_MAX_LIVES;
    this.shieldUntil = 0;
    this.doubleFireUntil = 0;
    this.doubleScoreUntil = 0;
    this.invincibleUntil = 0;
    this.lastShotAt = 0;
    this.setPosition(GAME_WIDTH * 0.5, GAME_HEIGHT - 120);
    this.setVelocity(0, 0);
    this.setAlpha(1);
    this.clearTint();
  }
}
