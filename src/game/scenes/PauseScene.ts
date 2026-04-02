import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { uiFont, uiPx } from '../ui';

export type PauseSceneFlags = {
  showCollisionDebug: boolean;
  showFps: boolean;
  musicVolume: number;
  sfxVolume: number;
};

export type PauseSceneData = {
  getFlags?: () => PauseSceneFlags;
  onTogglePause?: () => void;
  onToggleCollision?: () => void;
  onToggleFps?: () => void;
  onSetMusicVolume?: (value: number) => void;
  onSetSfxVolume?: (value: number) => void;
};

export class PauseScene extends Phaser.Scene {
  private sceneData: PauseSceneData = {};
  private pauseHitboxLabel?: Phaser.GameObjects.Text;
  private pauseFpsLabel?: Phaser.GameObjects.Text;
  private musicSlider?: {
    label: Phaser.GameObjects.Text;
    track: Phaser.GameObjects.Rectangle;
    fill: Phaser.GameObjects.Rectangle;
    knob: Phaser.GameObjects.Arc;
    leftX: number;
    width: number;
    setValue: (value: number, notify?: boolean) => void;
  };
  private sfxSlider?: {
    label: Phaser.GameObjects.Text;
    track: Phaser.GameObjects.Rectangle;
    fill: Phaser.GameObjects.Rectangle;
    knob: Phaser.GameObjects.Arc;
    leftX: number;
    width: number;
    setValue: (value: number, notify?: boolean) => void;
  };
  private activeSlider: ((pointer: Phaser.Input.Pointer) => void) | null = null;

  constructor() {
    super('pause');
  }

  init(data: PauseSceneData) {
    this.sceneData = data ?? {};
  }

  create() {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const r = uiPx(44);

    const bg = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.55).setDepth(40);

    const circle = this.add
      .graphics()
      .setAlpha(0.4)
      .setDepth(41);
    circle.fillStyle(0x1b2a12, 1);
    circle.lineStyle(2, 0x8db34b, 1);
    circle.fillCircle(cx, cy, r);
    circle.strokeCircle(cx, cy, r);

    const triSize = uiPx(22);
    const triX = cx + uiPx(5);
    const triangle = this.add.graphics().setDepth(41);
    triangle.fillStyle(0xb8de6b, 1);
    triangle.fillTriangle(
      triX - triSize * 0.5, cy - triSize,
      triX - triSize * 0.5, cy + triSize,
      triX + triSize,       cy
    );

    const zone = this.add
      .zone(cx, cy, r * 2, r * 2)
      .setDepth(42)
      .setInteractive({ useHandCursor: true });

    zone.on('pointerover', () => {
      circle.clear();
      circle.fillStyle(0x2d421b, 1);
      circle.lineStyle(2, 0x8db34b, 1);
      circle.fillCircle(cx, cy, r);
      circle.strokeCircle(cx, cy, r);
    });
    zone.on('pointerout', () => {
      circle.clear();
      circle.fillStyle(0x1b2a12, 1);
      circle.lineStyle(2, 0x8db34b, 1);
      circle.fillCircle(cx, cy, r);
      circle.strokeCircle(cx, cy, r);
    });
    zone.on('pointerup', () => this.sceneData.onTogglePause?.());

    const makeButton = (y: number, label: string, onClick: () => void) => {
      const w = uiPx(220);
      const h = uiPx(38);
      const btnBg = this.add
        .rectangle(cx, y, w, h, 0x0b1426, 1)
        .setStrokeStyle(1, 0x8db34b, 1)
        .setAlpha(0.4)
        .setDepth(41);
      const btnLabel = this.add
        .text(cx, y, label, {
          fontFamily: 'Aquire',
          fontSize: uiFont(13),
          fontStyle: 'bold',
          color: '#ddecc8'
        })
        .setOrigin(0.5, 0.5)
        .setDepth(42);
      const btnZone = this.add
        .zone(cx, y, w, h)
        .setDepth(43)
        .setInteractive({ useHandCursor: true });

      btnZone.on('pointerover', () => btnBg.setFillStyle(0x132235, 1));
      btnZone.on('pointerout', () => btnBg.setFillStyle(0x0b1426, 1));
      btnZone.on('pointerup', onClick);

      return { btnBg, btnLabel, btnZone };
    };

    const makeSlider = (
      y: number,
      label: string,
      getValue: () => number,
      onChange: (value: number) => void
    ) => {
      const w = uiPx(220);
      const h = uiPx(10);
      const knobR = uiPx(7);
      const leftX = cx - w / 2;
      const value = Phaser.Math.Clamp(getValue(), 0, 1);

      const labelText = this.add
        .text(cx, y - uiPx(26), '', {
          fontFamily: 'Aquire',
          fontSize: uiFont(12),
          fontStyle: 'bold',
          color: '#ddecc8'
        })
        .setOrigin(0.5, 0.0)
        .setDepth(41);

      const track = this.add
        .rectangle(cx, y, w, h, 0x0b1426, 1)
        .setStrokeStyle(1, 0x8db34b, 1)
        .setAlpha(0.4)
        .setDepth(41);

      const fill = this.add
        .rectangle(leftX, y, w * value, h, 0x8db34b, 1)
        .setOrigin(0, 0.5)
        .setAlpha(0.4)
        .setDepth(42);

      const knob = this.add
        .circle(leftX + w * value, y, knobR, 0xb8de6b, 1)
        .setDepth(43);

      const zone = this.add
        .zone(cx, y, w, h * 3)
        .setDepth(44)
        .setInteractive({ useHandCursor: true });

      const setValue = (next: number, notify = true) => {
        const clamped = Phaser.Math.Clamp(next, 0, 1);
        fill.width = w * clamped;
        knob.x = leftX + w * clamped;
        labelText.setText(`${label}: ${Math.round(clamped * 100)}%`);
        if (notify) onChange(clamped);
      };

      labelText.setText(`${label}: ${Math.round(value * 100)}%`);

      const updateFromPointer = (pointer: Phaser.Input.Pointer) => {
        const t = (pointer.x - leftX) / w;
        setValue(t);
      };

      zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        this.activeSlider = updateFromPointer;
        updateFromPointer(pointer);
      });

      return { track, fill, knob, label: labelText, setValue, leftX, width: w };
    };

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.activeSlider?.(pointer);
    });
    this.input.on('pointerup', () => {
      this.activeSlider = null;
    });

    const sliderStartY = cy + uiPx(84);
    const sliderGap = uiPx(46);
    const btnStartY = sliderStartY + sliderGap * 2 + uiPx(8);
    const btnGap = uiPx(12);

    const musicSlider = makeSlider(
      sliderStartY,
      'Musica',
      () => this.getMusicVolume(),
      (value) => {
        this.sceneData.onSetMusicVolume?.(value);
      }
    );
    const sfxSlider = makeSlider(
      sliderStartY + sliderGap,
      'Efeitos',
      () => this.getSfxVolume(),
      (value) => {
        this.sceneData.onSetSfxVolume?.(value);
      }
    );

    const hitboxBtn = makeButton(btnStartY, this.getHitboxLabel(), () => {
      this.sceneData.onToggleCollision?.();
      this.refreshLabels();
    });
    const fpsBtn = makeButton(btnStartY + uiPx(38) + btnGap, this.getFpsLabel(), () => {
      this.sceneData.onToggleFps?.();
      this.refreshLabels();
    });

    this.musicSlider = musicSlider;
    this.sfxSlider = sfxSlider;
    this.pauseHitboxLabel = hitboxBtn.btnLabel;
    this.pauseFpsLabel = fpsBtn.btnLabel;

    this.add
      .container(0, 0, [
        bg,
        circle,
        triangle,
        zone,
        musicSlider.label,
        musicSlider.track,
        musicSlider.fill,
        musicSlider.knob,
        sfxSlider.label,
        sfxSlider.track,
        sfxSlider.fill,
        sfxSlider.knob,
        hitboxBtn.btnBg,
        hitboxBtn.btnLabel,
        hitboxBtn.btnZone,
        fpsBtn.btnBg,
        fpsBtn.btnLabel,
        fpsBtn.btnZone
      ])
      .setDepth(40);
  }

  public refreshLabels() {
    this.updateSliderVisuals();
    if (this.pauseHitboxLabel) {
      this.pauseHitboxLabel.setText(this.getHitboxLabel());
      this.pauseHitboxLabel.setOrigin(0.5);
    }
    if (this.pauseFpsLabel) {
      this.pauseFpsLabel.setText(this.getFpsLabel());
      this.pauseFpsLabel.setOrigin(0.5);
    }
  }

  private getFlags(): PauseSceneFlags {
    return this.sceneData.getFlags?.() ?? {
      showCollisionDebug: false,
      showFps: false,
      musicVolume: 0.22,
      sfxVolume: 1
    };
  }

  private getHitboxLabel() {
    const { showCollisionDebug } = this.getFlags();
    return showCollisionDebug ? 'Colisoes: ON' : 'Colisoes: OFF';
  }

  private getFpsLabel() {
    const { showFps } = this.getFlags();
    return showFps ? 'FPS: ON' : 'FPS: OFF';
  }

  private getMusicVolume() {
    return this.getFlags().musicVolume;
  }

  private getSfxVolume() {
    return this.getFlags().sfxVolume;
  }

  private updateSliderVisuals() {
    this.musicSlider?.setValue(this.getMusicVolume(), false);
    this.sfxSlider?.setValue(this.getSfxVolume(), false);
  }
}
