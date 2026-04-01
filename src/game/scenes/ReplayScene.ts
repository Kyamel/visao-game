// $lib/game/scenes/ReplayScene.ts
//
// Renderiza um replay determinístico usando a engine canônica.
// Phaser é apenas o renderer — toda a lógica vem da engine.
// Os frames são pré-simulados em create() e avançados a 60 ticks/s em update().

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { createReplaySession } from '$lib/engine/replay';
import {
  TICK_RATE,
  PLAYER_START_X,
  PLAYER_START_Y,
  PLAYER_R,
  FIGHTER_R,
  ASTEROID_R,
  BOSS_R,
  EBULLET_R,
  POWERUP_R
} from '$lib/engine/constants';
import { EnemyKind, EngineEventKind } from '$lib/engine/types';
import type { EngineFrame, EngineEvent } from '$lib/engine/types';
import type { ReplayData } from '../types';
import { syncPool, enemyTexture, powerUpTexture } from '../rendering';
import type { SpritePool } from '../rendering';
import { uiFont, uiPx } from '../ui/metrics';
import {
  readPersistedBoolAsync,
  readPersistedBoolSync,
  writePersistedBool
} from '../persistedBool';

const MAX_FRAME_DELTA_MS = 250;
const LS_MUTE_KEY = 'vj_sound_muted';
const LS_DEBUG_KEY = 'vj_debug_collision';
const LS_FPS_KEY = 'vj_show_fps';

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
  private isPaused = false;

  private stars!: Phaser.GameObjects.TileSprite;
  private playerSprite!: Phaser.GameObjects.Image;
  private shieldCircle!: Phaser.GameObjects.Arc;
  private pauseBtn!: Phaser.GameObjects.Text;
  private debugGraphics?: Phaser.GameObjects.Graphics;
  private showCollisionDebug = false;
  private lastFrame?: EngineFrame;
  private pauseOverlay?: Phaser.GameObjects.Container;
  private pauseMuteLabel?: Phaser.GameObjects.Text;
  private pauseHitboxLabel?: Phaser.GameObjects.Text;
  private pauseFpsLabel?: Phaser.GameObjects.Text;
  private statusBadge?: Phaser.GameObjects.Text;
  private fpsText?: Phaser.GameObjects.Text;
  private showFps = false;
  private fpsAccumulator = 0;
  private lastFpsValue = -1;
  private hudSecondRowY = 0;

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
  private onPauseKey = (event: KeyboardEvent) => {
    event.preventDefault();
    this.togglePause();
  };

  constructor() {
    super('replay');
  }

  init(data: ReplayData) {
    this.replayData = data;
  }

  create() {
    this.isPaused = false;
    this.tickAccumulator = 0;

    const applyMute = (value: boolean) => {
      this.sound.mute = value;
      this.registry.set('__mute', value);
      this.updatePauseOverlayLabels();
    };

    const applyCollisionDebug = (value: boolean) => {
      this.showCollisionDebug = value;
      this.registry.set('__showCollisionDebug', value);
      if (this.debugGraphics) {
        this.debugGraphics.setVisible(this.showCollisionDebug);
        if (!this.showCollisionDebug) this.debugGraphics.clear();
      }
      if (this.showCollisionDebug && this.lastFrame) {
        this.renderCollisionDebug(this.lastFrame);
      }
      this.updatePauseOverlayLabels();
    };

    const applyFps = (value: boolean) => {
      this.showFps = value;
      this.registry.set('__showFps', value);
      if (this.fpsText) {
        this.fpsText.setVisible(this.showFps);
        if (this.showFps) this.positionFpsText();
      }
      this.updatePauseOverlayLabels();
    };

    const registryMute = this.registry.get('__mute') as boolean | undefined;
    const muteFallback = registryMute ?? this.sound.mute;
    applyMute(readPersistedBoolSync(LS_MUTE_KEY, muteFallback));
    void readPersistedBoolAsync(LS_MUTE_KEY, muteFallback).then((value) => {
      if (value !== this.sound.mute) applyMute(value);
    });

    const registryDebug = this.registry.get('__showCollisionDebug') === true;
    applyCollisionDebug(readPersistedBoolSync(LS_DEBUG_KEY, registryDebug));
    void readPersistedBoolAsync(LS_DEBUG_KEY, registryDebug).then((value) => {
      if (value !== this.showCollisionDebug) applyCollisionDebug(value);
    });

    const registryFps = this.registry.get('__showFps') === true;
    applyFps(readPersistedBoolSync(LS_FPS_KEY, registryFps));
    void readPersistedBoolAsync(LS_FPS_KEY, registryFps).then((value) => {
      if (value !== this.showFps) applyFps(value);
    });

    const sidePad = uiPx(24);
    const topY = uiPx(24);
    const secondRowY = uiPx(54);
    const panelY = uiPx(50);
    const panelH = uiPx(70);
    const pauseY = uiPx(36);
    const bossBarY = uiPx(98);
    const bossBarW = GAME_WIDTH - sidePad * 2;
    this.hudSecondRowY = secondRowY;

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
      .setScale(2.0);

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

    // Pause button — centro do HUD
    this.pauseBtn = this.add
      .text(GAME_WIDTH / 2, pauseY, '⏸', {
        fontFamily: 'Arial',
        fontSize: uiFont(22),
        color: '#ddecc8'
      })
      .setOrigin(0.5)
      .setDepth(22)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => this.pauseBtn.setAlpha(0.7))
      .on('pointerout', () => this.pauseBtn.setAlpha(1))
      .on('pointerup', () => this.togglePause());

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
    this.statusBadge = this.add
      .text(GAME_WIDTH / 2, secondRowY, 'REPLAY', {
        fontFamily: 'Arial',
        fontSize: uiFont(11),
        fontStyle: 'bold',
        color: '#ff4d4d'
      })
      .setOrigin(0.5, 0)
      .setDepth(22);

    this.fpsText = this.add
      .text(0, secondRowY, '', {
        fontFamily: 'Arial',
        fontSize: uiFont(11),
        fontStyle: 'bold',
        color: '#8cc7ff'
      })
      .setDepth(22)
      .setVisible(this.showFps);
    this.positionFpsText();

    this.debugGraphics = this.add.graphics().setDepth(25).setVisible(this.showCollisionDebug);
    this.input.keyboard?.on('keydown-SPACE', this.onPauseKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-SPACE', this.onPauseKey);
    });

    this.playMusic();
  }

  update(_time: number, delta: number) {
    const safeDelta = Math.min(delta, MAX_FRAME_DELTA_MS);
    this.updateFpsDisplay(safeDelta);
    const starSpeedPerSec = 84; // 1.4 px/frame @ 60fps
    if (!this.isPaused) {
      this.stars.tilePositionY -= (safeDelta / 1000) * starSpeedPerSec;
    }

    if (this.isPaused) return;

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
    this.lastFrame = frame;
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
    syncPool(this, this.enemyPool, frame.enemies, (e) => enemyTexture(frame.tick, e.kind), 8);
    for (const e of frame.enemies) {
      const sprite = this.enemyPool.get(e.id);
      if (!sprite) continue;
      if (e.kind === EnemyKind.Fighter) {
        sprite.setScale(0.6);
      }
    }
    syncPool(this, this.playerBulletPool, frame.playerBullets, 'playerBullet', 7);
    syncPool(this, this.enemyBulletPool, frame.enemyBullets, 'enemyBullet', 7);
    syncPool(this, this.powerUpPool, frame.powerUps, (p) => powerUpTexture(p.kind), 8);

    for (const ev of frame.events) {
      this.handleEvent(ev);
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

    this.renderCollisionDebug(frame);
  }

  private showReplayEnd() {
    this.sound.get('bgm')?.stop();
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

  // Pause

  private togglePause() {
    this.isPaused = !this.isPaused;
    this.pauseBtn.setText(this.isPaused ? '▶' : '⏸');
    if (this.isPaused) this.tickAccumulator = 0;

    const bgm = this.sound.get('bgm');
    if (this.isPaused) {
      if (bgm?.isPlaying) bgm.pause();
      this.showPauseOverlay();
    } else {
      if (bgm && !bgm.isPlaying) bgm.resume();
      this.pauseOverlay?.destroy();
      this.pauseOverlay = undefined;
      this.pauseMuteLabel = undefined;
      this.pauseHitboxLabel = undefined;
      this.pauseFpsLabel = undefined;
    }
  }

  private showPauseOverlay() {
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

    zone.on('pointerover', () => { circle.clear(); circle.fillStyle(0x8db34b, 0.30); circle.lineStyle(2, 0x8db34b, 0.7); circle.fillCircle(cx, cy, r); circle.strokeCircle(cx, cy, r); });
    zone.on('pointerout',  () => { circle.clear(); circle.fillStyle(0x8db34b, 0.18); circle.lineStyle(2, 0x8db34b, 0.45); circle.fillCircle(cx, cy, r); circle.strokeCircle(cx, cy, r); });
    zone.on('pointerup',   () => this.togglePause());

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
    const muteLabel = this.sound.mute ? 'Som: mutado' : 'Som: ligado';
    const hitboxLabel = this.showCollisionDebug ? 'Colisões: ON' : 'Colisões: OFF';
    const fpsLabel = this.showFps ? 'FPS: ON' : 'FPS: OFF';

    const muteBtn = makeButton(btnStartY, muteLabel, () => {
      this.sound.mute = !this.sound.mute;
      this.registry.set('__mute', this.sound.mute);
      writePersistedBool(LS_MUTE_KEY, this.sound.mute);
      this.updatePauseOverlayLabels();
    });
    const hitboxBtn = makeButton(btnStartY + uiPx(38) + btnGap, hitboxLabel, () => {
      this.showCollisionDebug = !this.showCollisionDebug;
      this.registry.set('__showCollisionDebug', this.showCollisionDebug);
      writePersistedBool(LS_DEBUG_KEY, this.showCollisionDebug);
      if (this.debugGraphics) {
        this.debugGraphics.setVisible(this.showCollisionDebug);
        if (!this.showCollisionDebug) this.debugGraphics.clear();
      }
      if (this.showCollisionDebug && this.lastFrame) {
        this.renderCollisionDebug(this.lastFrame);
      }
      this.updatePauseOverlayLabels();
    });
    const fpsBtn = makeButton(btnStartY + (uiPx(38) + btnGap) * 2, fpsLabel, () => {
      this.showFps = !this.showFps;
      this.registry.set('__showFps', this.showFps);
      writePersistedBool(LS_FPS_KEY, this.showFps);
      if (this.fpsText) {
        this.fpsText.setVisible(this.showFps);
        if (this.showFps) this.positionFpsText();
      }
      this.updatePauseOverlayLabels();
    });

    this.pauseMuteLabel = muteBtn.btnLabel;
    this.pauseHitboxLabel = hitboxBtn.btnLabel;
    this.pauseFpsLabel = fpsBtn.btnLabel;

    this.pauseOverlay = this.add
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

  private updatePauseOverlayLabels() {
    if (this.pauseMuteLabel) {
      this.pauseMuteLabel.setText(this.sound.mute ? 'Som: mutado' : 'Som: ligado');
    }
    if (this.pauseHitboxLabel) {
      this.pauseHitboxLabel.setText(this.showCollisionDebug ? 'Colisões: ON' : 'Colisões: OFF');
    }
    if (this.pauseFpsLabel) {
      this.pauseFpsLabel.setText(this.showFps ? 'FPS: ON' : 'FPS: OFF');
    }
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
      const gap = uiPx(8);
      const bounds = this.statusBadge.getBounds();
      this.fpsText.setOrigin(0, 0);
      this.fpsText.setPosition(bounds.right + gap, this.hudSecondRowY);
    } else {
      this.fpsText.setOrigin(0.5, 0);
      this.fpsText.setPosition(GAME_WIDTH / 2, this.hudSecondRowY);
    }
  }

  private renderCollisionDebug(frame: EngineFrame) {
    if (!this.debugGraphics) return;
    const g = this.debugGraphics;
    g.clear();
    if (!this.showCollisionDebug) return;

    const draw = (x: number, y: number, r: number, color: number, alpha = 0.7) => {
      g.lineStyle(1, color, alpha);
      g.strokeCircle(x, y, r);
    };

    const enemyR = (kind: EnemyKind) => {
      if (kind === EnemyKind.Boss) return BOSS_R;
      if (kind === EnemyKind.Asteroid) return ASTEROID_R;
      return FIGHTER_R;
    };

    draw(frame.player.x, frame.player.y, PLAYER_R, 0x8db34b, 0.9);

    for (const e of frame.enemies) {
      draw(e.x, e.y, enemyR(e.kind), 0xff8ed8, 0.8);
    }

    for (const b of frame.playerBullets) {
      draw(b.x, b.y, EBULLET_R, 0xb8de6b, 0.7);
    }

    for (const b of frame.enemyBullets) {
      draw(b.x, b.y, EBULLET_R, 0xff6b6b, 0.7);
    }

    for (const p of frame.powerUps) {
      draw(p.x, p.y, POWERUP_R, 0x8db34b, 0.55);
    }
  }

  private handleEvent(ev: EngineEvent) {
    switch (ev.kind) {
      case EngineEventKind.Shot:
        this.sound.play('shoot', { volume: 0.12 });
        break;

      case EngineEventKind.PlayerHit:
        this.sound.play('hit', { volume: 0.22 });
        this.cameras.main.shake(90, 0.007);
        break;

      case EngineEventKind.EnemyDestroyed: {
        this.sound.play('explosion', { volume: ev.enemyKind === EnemyKind.Boss ? 0.38 : 0.22 });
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
        break;
      }

      case EngineEventKind.PowerupCollected:
        this.sound.play('pickup', { volume: 0.2 });
        break;

      case EngineEventKind.BossSpawned:
        this.sound.play('boss', { volume: 0.24 });
        break;
    }
  }

  private playMusic() {
    if (!this.sound.get('bgm')) {
      this.sound.add('bgm', { loop: true, volume: 0.22 });
    }
    const bgm = this.sound.get('bgm');
    if (bgm && !bgm.isPlaying) bgm.play();
  }
}
