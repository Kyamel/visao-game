import type Phaser from 'phaser';
import type { EngineFrame } from '$lib/engine/v-1.0.0/types';
import { PLAYER_START_X, PLAYER_START_Y } from '$lib/engine/v-1.0.0/constants';

type PlayerFrame = EngineFrame['player'];

type PlayerRendererOptions = {
  depth: number;
  shieldDepth: number;
  scale: number;
  shieldRadius: number;
  shieldColor: number;
  shieldAlpha: number;
  animTickScale: number;
  idleFrameDivisor: number;
  idleFrameCount: number;
  invincibleTint: number;
  invincibleBlinkTicks: number;
};

const DEFAULT_OPTIONS: PlayerRendererOptions = {
  depth: 10,
  shieldDepth: 9,
  scale: 1.5,
  shieldRadius: 34,
  shieldColor: 0x4488ff,
  shieldAlpha: 0,
  animTickScale: 0.7,
  idleFrameDivisor: 8,
  idleFrameCount: 3,
  invincibleTint: 0x8fd0ff,
  invincibleBlinkTicks: 8
};

export class PlayerRenderer {
  private sprite: Phaser.GameObjects.Image;
  private shield: Phaser.GameObjects.Arc;
  private lastX: number;
  private options: PlayerRendererOptions;

  constructor(scene: Phaser.Scene, options: Partial<PlayerRendererOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.sprite = scene.add
      .image(PLAYER_START_X, PLAYER_START_Y, 'player_0')
      .setDepth(this.options.depth)
      .setScale(this.options.scale);

    this.shield = scene.add
      .circle(0, 0, this.options.shieldRadius, this.options.shieldColor, this.options.shieldAlpha)
      .setStrokeStyle(2, this.options.shieldColor, 1)
      .setDepth(this.options.shieldDepth)
      .setVisible(false);

    this.lastX = PLAYER_START_X;
  }

  update(frame: PlayerFrame, tick: number) {
    const animTick = tick * this.options.animTickScale;
    this.updateAnimation(animTick, frame.x);
    this.sprite.setPosition(frame.x, frame.y);
    this.sprite.setAlpha(frame.debugInvincible ? 0.55 : 1);
    this.shield.setPosition(frame.x, frame.y).setVisible(frame.shieldActive);
    if (frame.shieldActive) {
      if (frame.shieldBlink) {
        const blinkOn = tick % 6 < 3;
        this.shield.setAlpha(blinkOn ? 0.95 : 0.2);
      } else {
        this.shield.setAlpha(0.8);
      }
    } else {
      this.shield.setAlpha(0);
    }

    if (frame.invincible) {
      const blinkOn = tick % this.options.invincibleBlinkTicks < this.options.invincibleBlinkTicks / 2;
      if (blinkOn) {
        this.sprite.setTint(this.options.invincibleTint);
      } else {
        this.sprite.clearTint();
      }
    } else {
      this.sprite.clearTint();
    }

    if (frame.spinShotActive) {
      this.sprite.setRotation(frame.spinAngle + Math.PI / 2);
    } else {
      this.sprite.setRotation(0);
    }

    this.lastX = frame.x;
  }

  private updateAnimation(tick: number, currentX: number) {
    this.sprite.flipX = false;

    if (currentX > this.lastX) {
      this.sprite.flipX = true;
      this.sprite.setTexture('player_moving_h');
      return;
    }

    if (currentX < this.lastX) {
      this.sprite.setTexture('player_moving_h');
      return;
    }

    const frameIndex = (Math.floor(tick / this.options.idleFrameDivisor) % this.options.idleFrameCount) + 1;
    this.sprite.setTexture(`player_${frameIndex}`);
  }
}
