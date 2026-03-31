// $lib/game/scenes/ReplayScene.ts
//
// Renderiza um replay determinístico usando a engine canônica.
// Phaser é apenas o renderer — toda a lógica vem da engine.
// Os frames são pré-simulados em create() e avançados a 60 ticks/s em update().

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { createReplaySession } from '$lib/engine/replay';
import { TICK_RATE, PLAYER_START_X, PLAYER_START_Y } from '$lib/engine/constants';
import { EnemyKind, EngineEventKind } from '$lib/engine/types';
import type { EngineFrame } from '$lib/engine/types';
import type { ReplayData } from '../types';
import { syncPool, enemyTexture, powerUpTexture } from '../rendering';
import type { SpritePool } from '../rendering';
import { uiFont, uiPx } from '../ui/metrics';

const MAX_FRAME_DELTA_MS = 250;

function formatHudTime(tick: number, tickRate: number) {
  const safeRate = tickRate > 0 ? tickRate : TICK_RATE;
  const totalMs = Math.floor((tick / safeRate) * 1000);
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const millis = totalMs % 1000;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const ms = String(millis).padStart(3, '0');
  return `${mm}:${ss}:${ms}`;
}

export class ReplayScene extends Phaser.Scene {
  private frames: EngineFrame[] = [];
  private frameIdx = 0;
  private tickAccumulator = 0;
  private endShown = false;

  private stars!: Phaser.GameObjects.TileSprite;
  private playerSprite!: Phaser.GameObjects.Image;
  private shieldCircle!: Phaser.GameObjects.Arc;

  private enemyPool: SpritePool = new Map();
  private playerBulletPool: SpritePool = new Map();
  private enemyBulletPool: SpritePool = new Map();
  private powerUpPool: SpritePool = new Map();

  private hudScore!: Phaser.GameObjects.Text;
  private hudLives!: Phaser.GameObjects.Text;
  private hudTime!: Phaser.GameObjects.Text;
  private hudStatus!: Phaser.GameObjects.Text;
  private bossBarFrame!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private lastHudScore = -1;
  private lastHudLives = -1;
  private lastHudStatus = '';
  private lastHudTimeBucket = -1;

  private replayData!: ReplayData;

  constructor() {
    super('replay');
  }

  init(data: ReplayData) {
    this.replayData = data;
  }

  create() {
    const sidePad = uiPx(24);
    const topY = uiPx(24);
    const secondRowY = uiPx(54);
    const panelY = uiPx(50);
    const panelH = uiPx(70);
    const bossBarY = uiPx(98);
    const bossBarW = GAME_WIDTH - sidePad * 2;

    // Pré-simula todos os frames
    const session = createReplaySession(
      {
        runId: this.replayData.runId,
        seed: this.replayData.seed,
        engineVersion: this.replayData.engineVersion,
        config: this.replayData.config
      },
      this.replayData.inputs,
      this.replayData.finalTick
    );

    while (!session.isOver()) {
      this.frames.push(session.step());
    }

    // Background
    this.stars = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.92)
      .setDepth(0);

    // Player
    this.shieldCircle = this.add
      .circle(0, 0, 34, 0x4488ff, 0.3)
      .setDepth(9)
      .setVisible(false);

    this.playerSprite = this.add
      .image(PLAYER_START_X, PLAYER_START_Y, 'player')
      .setDepth(10)
      .setScale(0.5);

    // HUD background
    this.add
      .rectangle(GAME_WIDTH / 2, panelY, GAME_WIDTH - sidePad, panelH, 0x0b1426, 0.72)
      .setStrokeStyle(1, 0x8db34b, 0.3)
      .setDepth(20);

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial',
      fontSize: uiFont(18),
      color: '#f0f7e4',
      fontStyle: 'bold'
    };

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
        fontFamily: 'Arial',
        fontSize: uiFont(12),
        color: '#b5d0a0'
      })
      .setOrigin(1, 0)
      .setDepth(21);

    this.bossBarFrame = this.add
      .rectangle(GAME_WIDTH / 2, bossBarY, bossBarW, uiPx(12))
      .setStrokeStyle(1, 0xff8ed8, 0.55)
      .setDepth(21)
      .setVisible(false);

    this.bossBarFill = this.add
      .rectangle(sidePad, bossBarY, bossBarW, uiPx(10), 0xff8ed8, 0.9)
      .setOrigin(0, 0.5)
      .setDepth(21)
      .setVisible(false);

    // Badge REPLAY — abaixo do "menu" (mesma posição do OFFLINE no jogo)
    this.add
      .text(GAME_WIDTH / 2, secondRowY, 'REPLAY', {
        fontFamily: 'Arial',
        fontSize: uiFont(11),
        fontStyle: 'bold',
        color: '#ff4d4d'
      })
      .setOrigin(0.5, 0)
      .setDepth(22);

    this.tickAccumulator = 0;
  }

  update(_time: number, delta: number) {
    const safeDelta = Math.min(delta, MAX_FRAME_DELTA_MS);
    const starSpeedPerSec = 84; // 1.4 px/frame @ 60fps
    this.stars.tilePositionY -= (safeDelta / 1000) * starSpeedPerSec;

    if (this.frameIdx >= this.frames.length) {
      if (!this.endShown) {
        this.endShown = true;
        this.showReplayEnd();
      }
      return;
    }

    const tickRate = this.replayData.config?.tickRate ?? TICK_RATE;
    const msPerTick = 1000 / tickRate;
    this.tickAccumulator += safeDelta;

    const maxSteps = 5;
    let steps = 0;

    while (this.tickAccumulator >= msPerTick && steps < maxSteps) {
      if (this.frameIdx >= this.frames.length) break;
      this.renderFrame(this.frames[this.frameIdx++]);
      this.tickAccumulator -= msPerTick;
      steps += 1;
    }

    if (steps === maxSteps && this.tickAccumulator >= msPerTick) {
      // Evita acumular atraso infinito se o frame time estiver ruim.
      this.tickAccumulator = 0;
    }

    if (this.frameIdx >= this.frames.length && !this.endShown) {
      this.endShown = true;
      this.showReplayEnd();
    }
  }

  private renderFrame(frame: EngineFrame) {
    // Player
    this.playerSprite.setPosition(frame.player.x, frame.player.y).setVisible(true);

    const shieldOn = frame.player.shieldActive;
    this.shieldCircle.setPosition(frame.player.x, frame.player.y).setVisible(shieldOn);

    if (frame.player.invincible) {
      this.playerSprite.setAlpha(this.frameIdx % 8 < 4 ? 0.4 : 1);
    } else {
      this.playerSprite.setAlpha(1);
    }

    // Entities
    syncPool(this, this.enemyPool, frame.enemies, (e) => enemyTexture(e.kind), 8);
    syncPool(this, this.playerBulletPool, frame.playerBullets, 'playerBullet', 7);
    syncPool(this, this.enemyBulletPool, frame.enemyBullets, 'enemyBullet', 7);
    syncPool(this, this.powerUpPool, frame.powerUps, (p) => powerUpTexture(p.kind), 8);

    // Explosion flash for destroyed enemies
    for (const ev of frame.events) {
      if (ev.kind === EngineEventKind.EnemyDestroyed) {
        const r = ev.enemyKind === EnemyKind.Boss ? 32 : 16;
        const circle = this.add.circle(ev.x, ev.y, r, 0xff83cf, 0.8).setDepth(15);
        this.tweens.add({
          targets: circle,
          alpha: 0,
          scaleX: 2.5,
          scaleY: 2.5,
          duration: 220,
          ease: 'Power2',
          onComplete: () => circle.destroy()
        });
      }
    }

    // HUD
    const scoreInt = Math.floor(frame.score);
    if (scoreInt !== this.lastHudScore) {
      this.lastHudScore = scoreInt;
      this.hudScore.setText(`Score: ${scoreInt}`);
    }

    if (frame.player.lives !== this.lastHudLives) {
      this.lastHudLives = frame.player.lives;
      this.hudLives.setText(`Vidas: ${frame.player.lives}`);
    }

    const tickRate = this.replayData.config?.tickRate ?? TICK_RATE;
    const totalMs = Math.floor((frame.tick / tickRate) * 1000);
    const timeBucket = Math.floor(totalMs / 100);
    if (timeBucket !== this.lastHudTimeBucket) {
      this.lastHudTimeBucket = timeBucket;
      this.hudTime.setText(`Tempo: ${formatHudTime(frame.tick, tickRate)}`);
    }

    const boss = frame.enemies.find((e) => e.kind === EnemyKind.Boss);
    if (boss) {
      this.bossBarFrame.setVisible(true);
      this.bossBarFill.setVisible(true);
      const maxW = GAME_WIDTH - 40;
      this.bossBarFill.width = maxW * Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
    } else {
      this.bossBarFrame.setVisible(false);
      this.bossBarFill.setVisible(false);
    }

    const buffs: string[] = [];
    if (frame.player.shieldActive) buffs.push('escudo');
    if (frame.player.doubleFireActive) buffs.push('tiro 2×');
    if (frame.player.doubleScoreActive) buffs.push('score 2×');
    const status = `Buffs: ${buffs.length ? buffs.join(' · ') : '—'}`;
    if (status !== this.lastHudStatus) {
      this.lastHudStatus = status;
      this.hudStatus.setText(status);
    }
  }

  private showReplayEnd() {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const panelW = Math.min(uiPx(320), GAME_WIDTH - uiPx(60));
    const panelH = uiPx(240);
    const buttonW = uiPx(180);
    const buttonH = uiPx(52);
    const buttonY = cy + uiPx(78);

    this.add.rectangle(cx, cy, panelW, panelH, 0x07111f, 0.92).setDepth(50);

    this.add
      .text(cx, cy - uiPx(72), 'FIM DO REPLAY', {
        fontFamily: 'Arial',
        fontSize: uiFont(22),
        color: '#8db34b',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(51);

    const name = this.replayData.playerName ?? 'Jogador';
    this.add
      .text(cx, cy - uiPx(30), name, {
        fontFamily: 'Arial',
        fontSize: uiFont(15),
        color: '#ddecc8',
        wordWrap: { width: panelW - uiPx(40) }
      })
      .setOrigin(0.5)
      .setDepth(51);

    this.add
      .text(cx, cy + uiPx(14), `Score: ${this.replayData.score.toLocaleString('pt-BR')}`, {
        fontFamily: 'Arial',
        fontSize: uiFont(28),
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(51);

    // Botão voltar
    const btnBg = this.add
      .rectangle(cx, buttonY, buttonW, buttonH, 0x3a6520, 1)
      .setDepth(51)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(cx, buttonY, '← Voltar', {
        fontFamily: 'Arial',
        fontSize: uiFont(16),
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(52);

    btnBg.on('pointerup', () => {
      const onExit = this.registry.get('__onReplayExit') as (() => void) | undefined;
      if (onExit) {
        onExit();
      } else {
        window.history.back();
      }
    });

    btnBg.on('pointerover', () => btnBg.setFillStyle(0x4a7a2a));
    btnBg.on('pointerout', () => btnBg.setFillStyle(0x3a6520));
  }
}
