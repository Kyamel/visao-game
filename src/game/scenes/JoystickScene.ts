import Phaser from 'phaser';
import { InputBits } from '$lib/engine/types';
import { TextureKey } from '../assets';
import { uiPx } from '../ui/metrics';

export type JoystickSceneData = {
  getEnabled?: () => boolean;
  isBlocked?: (x: number, y: number) => boolean;
};

export class JoystickScene extends Phaser.Scene {
  private sceneData: JoystickSceneData = {};
  private joystickBase?: Phaser.GameObjects.Image;
  private joystickKnob?: Phaser.GameObjects.Arc;
  private joystickPointerId: number | null = null;
  private joystickActive = false;
  private joystickOrigin = new Phaser.Math.Vector2();
  private joystickVector = new Phaser.Math.Vector2();
  private joystickRadius = 0;
  private joystickDeadzone = 0;

  constructor() {
    super('joystick');
  }

  init(data: JoystickSceneData) {
    this.sceneData = data ?? {};
  }

  create() {
    const baseSize = uiPx(110);
    this.joystickRadius = uiPx(46);
    this.joystickDeadzone = uiPx(10);

    this.joystickBase = this.add
      .image(0, 0, TextureKey.Joystick)
      .setDisplaySize(baseSize, baseSize)
      .setAlpha(0.7)
      .setDepth(23)
      .setVisible(false);

    this.joystickKnob = this.add
      .circle(0, 0, uiPx(14), 0xffffff, 0.75)
      .setStrokeStyle(2, 0xb8de6b, 0.8)
      .setDepth(24)
      .setVisible(false);

    this.input.on('pointerdown', this.onJoystickDown, this);
    this.input.on('pointermove', this.onJoystickMove, this);
    this.input.on('pointerup', this.onJoystickUp, this);
    this.input.on('pointerupoutside', this.onJoystickUp, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.onJoystickDown, this);
      this.input.off('pointermove', this.onJoystickMove, this);
      this.input.off('pointerup', this.onJoystickUp, this);
      this.input.off('pointerupoutside', this.onJoystickUp, this);
    });
  }

  update() {
    if (this.joystickActive && !this.isEnabled()) {
      this.reset();
    }
  }

  public reset() {
    this.joystickActive = false;
    this.joystickPointerId = null;
    this.joystickVector.set(0, 0);
    this.joystickBase?.setVisible(false);
    this.joystickKnob?.setVisible(false);
  }

  public getInputBits(): number {
    if (!this.joystickActive) return 0;
    let b = 0;
    const dx = this.joystickVector.x;
    const dy = this.joystickVector.y;
    const dz = this.joystickDeadzone;
    if (dx > dz) b |= InputBits.Right;
    if (dx < -dz) b |= InputBits.Left;
    if (dy > dz) b |= InputBits.Down;
    if (dy < -dz) b |= InputBits.Up;
    return b;
  }

  private isEnabled(): boolean {
    return this.sceneData.getEnabled?.() ?? true;
  }

  private onJoystickDown(pointer: Phaser.Input.Pointer) {
    if (!this.isEnabled()) return;
    if (this.joystickActive) return;

    const x = pointer.worldX;
    const y = pointer.worldY;

    if (this.sceneData.isBlocked?.(x, y)) return;

    this.joystickActive = true;
    this.joystickPointerId = pointer.id;
    this.joystickOrigin.set(x, y);
    this.joystickVector.set(0, 0);

    this.joystickBase?.setPosition(x, y).setVisible(true);
    this.joystickKnob?.setPosition(x, y).setVisible(true);
  }

  private onJoystickMove(pointer: Phaser.Input.Pointer) {
    if (!this.joystickActive || pointer.id !== this.joystickPointerId) return;

    const dx = pointer.worldX - this.joystickOrigin.x;
    const dy = pointer.worldY - this.joystickOrigin.y;
    const dist = Math.hypot(dx, dy);
    const max = this.joystickRadius;

    let clampedX = dx;
    let clampedY = dy;

    if (dist > max) {
      const scale = max / dist;
      clampedX *= scale;
      clampedY *= scale;
    }

    this.joystickVector.set(clampedX, clampedY);
    this.joystickKnob?.setPosition(
      this.joystickOrigin.x + clampedX,
      this.joystickOrigin.y + clampedY
    );
  }

  private onJoystickUp(pointer: Phaser.Input.Pointer) {
    if (!this.joystickActive || pointer.id !== this.joystickPointerId) return;
    this.reset();
  }
}
