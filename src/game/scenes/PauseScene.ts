import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { uiFont, uiPx } from '../ui/metrics';

export type PauseSceneFlags = {
  mute: boolean;
  showCollisionDebug: boolean;
  showFps: boolean;
};

export type PauseSceneData = {
  getFlags?: () => PauseSceneFlags;
  onTogglePause?: () => void;
  onToggleMute?: () => void;
  onToggleCollision?: () => void;
  onToggleFps?: () => void;
};

export class PauseScene extends Phaser.Scene {
  private sceneData: PauseSceneData = {};
  private pauseMuteLabel?: Phaser.GameObjects.Text;
  private pauseHitboxLabel?: Phaser.GameObjects.Text;
  private pauseFpsLabel?: Phaser.GameObjects.Text;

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

    const circle = this.add.graphics().setDepth(41);
    circle.fillStyle(0x8db34b, 0.18);
    circle.lineStyle(2, 0x8db34b, 0.45);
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
      circle.fillStyle(0x8db34b, 0.30);
      circle.lineStyle(2, 0x8db34b, 0.7);
      circle.fillCircle(cx, cy, r);
      circle.strokeCircle(cx, cy, r);
    });
    zone.on('pointerout', () => {
      circle.clear();
      circle.fillStyle(0x8db34b, 0.18);
      circle.lineStyle(2, 0x8db34b, 0.45);
      circle.fillCircle(cx, cy, r);
      circle.strokeCircle(cx, cy, r);
    });
    zone.on('pointerup', () => this.sceneData.onTogglePause?.());

    const makeButton = (y: number, label: string, onClick: () => void) => {
      const w = uiPx(220);
      const h = uiPx(38);
      const btnBg = this.add
        .rectangle(cx, y, w, h, 0x0b1426, 0.92)
        .setStrokeStyle(1, 0x8db34b, 0.28)
        .setDepth(41);
      const btnLabel = this.add
        .text(cx, y, label, {
          fontFamily: 'Arial',
          fontSize: uiFont(13),
          fontStyle: 'bold',
          color: '#ddecc8'
        })
        .setOrigin(0.5)
        .setDepth(42);
      const btnZone = this.add
        .zone(cx, y, w, h)
        .setDepth(43)
        .setInteractive({ useHandCursor: true });

      btnZone.on('pointerover', () => btnBg.setFillStyle(0x132235, 0.95));
      btnZone.on('pointerout', () => btnBg.setFillStyle(0x0b1426, 0.92));
      btnZone.on('pointerup', onClick);

      return { btnBg, btnLabel, btnZone };
    };

    const btnStartY = cy + uiPx(78);
    const btnGap = uiPx(12);

    const muteBtn = makeButton(btnStartY, this.getMuteLabel(), () => {
      this.sceneData.onToggleMute?.();
      this.refreshLabels();
    });
    const hitboxBtn = makeButton(btnStartY + uiPx(38) + btnGap, this.getHitboxLabel(), () => {
      this.sceneData.onToggleCollision?.();
      this.refreshLabels();
    });
    const fpsBtn = makeButton(btnStartY + (uiPx(38) + btnGap) * 2, this.getFpsLabel(), () => {
      this.sceneData.onToggleFps?.();
      this.refreshLabels();
    });

    this.pauseMuteLabel = muteBtn.btnLabel;
    this.pauseHitboxLabel = hitboxBtn.btnLabel;
    this.pauseFpsLabel = fpsBtn.btnLabel;

    this.add
      .container(0, 0, [
        bg,
        circle,
        triangle,
        zone,
        muteBtn.btnBg,
        muteBtn.btnLabel,
        muteBtn.btnZone,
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
    if (this.pauseMuteLabel) this.pauseMuteLabel.setText(this.getMuteLabel());
    if (this.pauseHitboxLabel) this.pauseHitboxLabel.setText(this.getHitboxLabel());
    if (this.pauseFpsLabel) this.pauseFpsLabel.setText(this.getFpsLabel());
  }

  private getFlags(): PauseSceneFlags {
    return this.sceneData.getFlags?.() ?? {
      mute: false,
      showCollisionDebug: false,
      showFps: false
    };
  }

  private getMuteLabel() {
    const { mute } = this.getFlags();
    return mute ? 'Som: mutado' : 'Som: ligado';
  }

  private getHitboxLabel() {
    const { showCollisionDebug } = this.getFlags();
    return showCollisionDebug ? 'Colisoes: ON' : 'Colisoes: OFF';
  }

  private getFpsLabel() {
    const { showFps } = this.getFlags();
    return showFps ? 'FPS: ON' : 'FPS: OFF';
  }
}
