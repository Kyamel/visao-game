import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TextureKey } from '../enums';
import { uiFont, uiPx } from '../ui';

type HudSceneMode = 'game' | 'offline' | 'replay';

type HudSceneData = {
  mode?: HudSceneMode;
  showFps?: boolean;
  onPauseToggle?: () => void;
};

export type HudState = {
  score: number;
  lives: number;
  tick: number;
  tickRate: number;
  status: string;
  boss?: { hp: number; maxHp: number } | null;
  ghostCount?: number;
};

function formatHudTime(tick: number, tickRate: number) {
  const safeRate = tickRate > 0 ? tickRate : 60;
  const totalMs = Math.floor((tick / safeRate) * 1000);
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const millis = totalMs % 1000;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const ms = String(millis).padStart(3, '0');
  return `${mm}:${ss}:${ms}`;
}

export class HudScene extends Phaser.Scene {
  private onPauseToggle?: () => void;
  private mode: HudSceneMode = 'game';
  private showFps = false;
  private ready = false;

  private hudScore?: Phaser.GameObjects.Text;
  private hudLives?: Phaser.GameObjects.Text;
  private hudTime?: Phaser.GameObjects.Text;
  private hudStatus?: Phaser.GameObjects.Text;
  private pauseBtn?: Phaser.GameObjects.Text;
  private bossBarFrame?: Phaser.GameObjects.Rectangle;
  private bossBarFill?: Phaser.GameObjects.Rectangle;
  private statusBadge?: Phaser.GameObjects.Text;
  private fpsText?: Phaser.GameObjects.Text;

  private bossBarW = 0;
  private hudSecondRowY = 0;
  private lastHudScore = -1;
  private lastHudLives = -1;
  private lastHudStatus = '';
  private lastHudTimeBucket = -1;
  private lastGhostCount = -1;
  private ghostFlyers: Phaser.GameObjects.Image[] = [];
  private ghostIcons: Phaser.GameObjects.Image[] = [];
  private isGhostAnimating = false;
  private fpsAccumulator = 0;
  private lastFpsValue = -1;
  private pendingState?: HudState;
  private pendingPaused: boolean | null = null;

  constructor() {
    super('hud');
  }

  init(data: HudSceneData) {
    this.mode = data.mode ?? 'game';
    this.showFps = data.showFps ?? false;
    this.onPauseToggle = data.onPauseToggle;
  }

  create() {
    this.ready = false;
    this.lastHudScore = -1;
    this.lastHudLives = -1;
    this.lastHudStatus = '';
    this.lastHudTimeBucket = -1;
    this.lastGhostCount = -1;
    this.isGhostAnimating = false;
    this.pendingState = undefined;
    this.pendingPaused = null;
    this.ghostFlyers.forEach((flyer) => flyer.destroy());
    this.ghostFlyers = [];
    this.ghostIcons.forEach((icon) => icon.destroy());
    this.ghostIcons = [];

    const sidePad = uiPx(24);
    const topY = uiPx(24);
    const secondRowY = uiPx(54);
    const panelY = uiPx(50);
    const panelH = uiPx(70);
    const pauseY = uiPx(32);
    const bossBarY = uiPx(98);
    this.bossBarW = GAME_WIDTH - sidePad * 2;
    this.hudSecondRowY = secondRowY;

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Aquire',
      fontSize: uiFont(22),
      color: '#f0f7e4',
      fontStyle: 'bold'
    };

    this.add
      .rectangle(GAME_WIDTH / 2, panelY, GAME_WIDTH - sidePad, panelH, 0x0b1426, 1)
      .setFillStyle(0x0b1426, 1)
      .setAlpha(0.4)
      .setDepth(20);

    this.add
      .rectangle(GAME_WIDTH / 2, panelY, GAME_WIDTH - sidePad, panelH, 0x0b1426, 1)
      .setStrokeStyle(1, 0x8db34b, 1)
      .setFillStyle(0x000000, 0)
      .setDepth(21);  // sem preenchimento

    this.hudScore = this.add.text(sidePad, topY, 'Score: 0', textStyle).setDepth(21);
    this.hudLives = this.add
      .text(sidePad, secondRowY, 'Vidas: 3', { ...textStyle, fontSize: uiFont(14) })
      .setDepth(21);
    this.hudTime = this.add
      .text(GAME_WIDTH - sidePad, topY, 'Tempo: 00:00:000', {
        ...textStyle,
        fontSize: uiFont(14)
      })
      .setOrigin(1, 0)
      .setDepth(21);
    this.hudStatus = this.add
      .text(GAME_WIDTH - sidePad, secondRowY - uiPx(2), 'Buffs: —', {
        fontFamily: 'Aquire',
        fontSize: uiFont(12),
        color: '#b5d0a0'
      })
      .setOrigin(1, 0)
      .setDepth(21);

    this.pauseBtn = this.add
      .text(GAME_WIDTH / 2, pauseY, '⏸', {
        fontFamily: 'Arial',
        fontSize: uiFont(22),
        color: '#ddecc8'
      })
      .setOrigin(0.5)
      .setDepth(22)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.pauseBtn?.setColor('#b8de6b'))
      .on('pointerout', () => this.pauseBtn?.setColor('#ddecc8'))
      .on('pointerup', () => this.onPauseToggle?.());

    this.bossBarFrame = this.add
      .rectangle(GAME_WIDTH / 2, bossBarY, this.bossBarW, uiPx(12))
      .setStrokeStyle(1, 0xff8ed8, 1)
      .setDepth(21)
      .setVisible(false);

    this.bossBarFill = this.add
      .rectangle(sidePad, bossBarY, this.bossBarW, uiPx(10), 0xff8ed8, 1)
      .setOrigin(0, 0.5)
      .setDepth(21)
      .setVisible(false);

    if (this.mode === 'offline') {
      this.statusBadge = this.add
        .text(GAME_WIDTH / 2, secondRowY, 'OFFLINE', {
          fontFamily: 'Aquire',
          fontSize: uiFont(14),
          fontStyle: 'bold',
          color: '#ff9944'
        })
        .setOrigin(0.5, 0.5)
        .setDepth(22);
    } else if (this.mode === 'replay') {
      this.statusBadge = this.add
        .text(GAME_WIDTH / 2, secondRowY, 'REPLAY', {
          fontFamily: 'Aquire',
          fontSize: uiFont(11),
          fontStyle: 'bold',
          color: '#ff4d4d'
        })
        .setOrigin(0.5, 0.5)
        .setDepth(22);
    }

    this.fpsText = this.add
      .text(0, secondRowY, '', {
        fontFamily: 'Aquire',
        fontSize: uiFont(14),
        fontStyle: 'bold',
        color: '#8cc7ff'
      })
      .setDepth(22)
      .setVisible(this.showFps);
    this.positionFpsText();

    // Dois slots de ícone de ghost (ficam visíveis conforme acumulam)
    const ghostIconY = uiPx(100);
    const ghostSpacing = uiPx(22);
    for (let i = 0; i < 2; i++) {
      const icon = this.add
        .image(GAME_WIDTH / 2 + (i - 0.5) * ghostSpacing, ghostIconY, TextureKey.Ghost0)
        .setScale(0.5)
        .setDepth(22)
        .setVisible(false)
        .setTint(0xaaddff);
      this.ghostIcons.push(icon);
    }

    this.ready = true;

    if (this.pendingState) {
      this.updateHud(this.pendingState);
      this.pendingState = undefined;
    }

    if (this.pendingPaused !== null) {
      this.setPaused(this.pendingPaused);
      this.pendingPaused = null;
    }
  }

  private getGhostSlotPosition(slot: number) {
    const x = GAME_WIDTH / 2 + (slot - 0.5) * uiPx(22);
    const y = uiPx(100);
    return { x, y };
  }

  private createGhostFlyer(startX: number, startY: number) {
    const flyer = this.add
      .image(startX, startY, TextureKey.Ghost0)
      .setScale(0.45)
      .setDepth(25)
      .setAlpha(1);
    this.ghostFlyers.push(flyer);
    return flyer;
  }

  private animateGhostSprite(sprite: Phaser.GameObjects.Image, duration: number) {
    const frameAnim = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      loop: -1,
      ease: 'Linear',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const frameIndex = Math.floor(t * 4) % 4;
        sprite.setTexture(`ghost_${frameIndex}`);
      }
    });
    sprite.on('destroy', () => frameAnim.stop());
  }

  public animateGhostCollected(fromX: number, fromY: number, slotIndex: number) {
    this.isGhostAnimating = true;
    const target = this.getGhostSlotPosition(slotIndex);
    const flyer = this.createGhostFlyer(fromX, fromY);
    this.animateGhostSprite(flyer, 500);
    this.tweens.add({
      targets: flyer,
      x: target.x,
      y: target.y,
      scale: 0.35,
      duration: 1000,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        flyer.destroy();
        // Preenche o ícone só após a animação terminar
        if (slotIndex < this.ghostIcons.length) {
          this.ghostIcons[slotIndex]
            .setVisible(true)
            .setAlpha(1)
            .setTint(0xffffff);
        }
        this.isGhostAnimating = false;
      }
    });
  }

  public animateGhostsToCenter(fromX: number, fromY: number) {
    this.isGhostAnimating = true;
    const centerX = GAME_WIDTH / 2;
    const centerY = GAME_HEIGHT / 2 - uiPx(24);
    const activeIcons = this.ghostIcons.filter((_, index) => index < 2);
    activeIcons.forEach((icon) => {
      if (icon.visible) {
        const flyer = this.createGhostFlyer(icon.x, icon.y);
        this.animateGhostSprite(flyer, 500);
        icon.setAlpha(0.22).setTint(0xaaddff);
        this.tweens.add({
          targets: flyer,
          x: centerX,
          y: centerY,
          scale: 0.35,
          duration: 1000,
          ease: 'Cubic.easeInOut',
          onComplete: () => flyer.destroy()
        });
      }
    });

    const thirdFlyer = this.createGhostFlyer(fromX, fromY);
    this.animateGhostSprite(thirdFlyer, 500);
    this.tweens.add({
      targets: thirdFlyer,
      x: centerX,
      y: centerY,
      scale: 0.35,
      duration: 1000,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        thirdFlyer.destroy();
        const ring = this.add
          .circle(centerX, centerY, uiPx(22), 0xffffff, 0)
          .setStrokeStyle(2, 0x8db34b, 1)
          .setDepth(24);
        this.tweens.add({
          targets: ring,
          radius: uiPx(60),
          alpha: 0,
          duration: 420,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            ring.destroy();
            this.isGhostAnimating = false;
          }
        });
      }
    });
  }

  update(_time: number, delta: number) {
    this.updateFpsDisplay(delta);
  }

  public updateHud(state: HudState) {
    if (!this.ready || !this.hudScore || !this.hudLives || !this.hudTime || !this.hudStatus) {
      this.pendingState = state;
      return;
    }

    if (state.score !== this.lastHudScore) {
      this.lastHudScore = state.score;
      this.hudScore.setText(`Score: ${state.score}`);
    }

    if (state.lives !== this.lastHudLives) {
      this.lastHudLives = state.lives;
      this.hudLives.setText(`Vidas: ${state.lives}`);
    }

    const totalMs = Math.floor((state.tick / state.tickRate) * 1000);
    const timeBucket = Math.floor(totalMs / 100);
    if (timeBucket !== this.lastHudTimeBucket) {
      this.lastHudTimeBucket = timeBucket;
      this.hudTime.setText(`Tempo: ${formatHudTime(state.tick, state.tickRate)}`);
    }

    if (state.status !== this.lastHudStatus) {
      this.lastHudStatus = state.status;
      this.hudStatus.setText(state.status);
    }

    const ghostCount = Phaser.Math.Clamp(state.ghostCount ?? 0, 0, this.ghostIcons.length);
    if (ghostCount !== this.lastGhostCount) {
      this.lastGhostCount = ghostCount;
    }

    for (let i = 0; i < this.ghostIcons.length; i++) {
      if (!this.isGhostAnimating) {
        const active = i < ghostCount;
        this.ghostIcons[i].setVisible(active);
        if (active) {
          this.ghostIcons[i].setAlpha(1).setTint(0xffffff);
        }
      }
    }

    if (this.bossBarFrame && this.bossBarFill) {
      if (state.boss && state.boss.maxHp > 0) {
        this.bossBarFrame.setVisible(true);
        this.bossBarFill.setVisible(true);
        this.bossBarFill.width =
          this.bossBarW * Phaser.Math.Clamp(state.boss.hp / state.boss.maxHp, 0, 1);
      } else {
        this.bossBarFrame.setVisible(false);
        this.bossBarFill.setVisible(false);
      }
    }
  }

  public setPaused(paused: boolean) {
    if (!this.ready || !this.pauseBtn) {
      this.pendingPaused = paused;
      return;
    }
    this.pauseBtn.setText(paused ? '▶' : '⏸');
  }

  public setShowFps(show: boolean) {
    this.showFps = show;
    if (!this.fpsText) return;
    this.fpsText.setVisible(show);
    if (show) this.positionFpsText();
  }

  public isOverPauseButton(x: number, y: number): boolean {
    if (!this.pauseBtn) return false;
    const bounds = this.pauseBtn.getBounds();
    return bounds.contains(x, y);
  }

  private updateFpsDisplay(deltaMs: number) {
    if (!this.showFps || !this.fpsText) return;
    this.fpsAccumulator += deltaMs;
    if (this.fpsAccumulator < 250) return;
    this.fpsAccumulator = 0;
    const fps = Math.round(this.game.loop.actualFps);
    if (fps !== this.lastFpsValue) {
      this.lastFpsValue = fps;
      this.fpsText.setText(`FPS ${fps}`);
      this.positionFpsText();
    }
  }

  private positionFpsText() {
    if (!this.fpsText) return;
    if (this.statusBadge) {
      const gap = uiPx(10);
      const bounds = this.statusBadge.getBounds();
      this.fpsText.setOrigin(0.5, 0);
      this.fpsText.setPosition(GAME_WIDTH / 2, bounds.bottom + gap);
    } else {
      this.fpsText.setOrigin(0.5, 0.5);
      this.fpsText.setPosition(GAME_WIDTH / 2, this.hudSecondRowY);
    }
  }
}
