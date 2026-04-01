// $lib/game/scenes/GameScene.ts
//
// Renderer puro da engine determinística.
// TODA a lógica de jogo (colisões, spawns, score, power-ups, boss) está em step.ts.
// GameScene lê o teclado, avança a engine, e renderiza o EngineFrame resultante.

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { createEngineSession } from '$lib/engine/session';
import { InputBits, EnemyKind, EngineEventKind, EndReason } from '$lib/engine/types';
import type { EngineSession } from '$lib/engine/session';
import type { EngineFrame, EngineEvent, RunContext } from '$lib/engine/types';
import {
  ENGINE_VERSION,
  TICK_RATE,
  WORLD_W,
  WORLD_H,
  PLAYER_START_X,
  PLAYER_START_Y,
  PLAYER_LIVES,
  PLAYER_R,
  FIGHTER_R,
  ASTEROID_R,
  BOSS_R,
  EBULLET_R,
  POWERUP_R
} from '$lib/engine/constants';
import type { StartRunResponse, GameOverData } from '../types';
import { startRun } from '../services';
import { syncPool, enemyTexture, powerUpTexture } from '../rendering';
import type { SpritePool } from '../rendering';
import { uiFont, uiPx } from '../ui/metrics';
import { saveOfflineReplay } from '../offlineReplayStore';
import {
  readPersistedBoolAsync,
  readPersistedBoolSync,
  writePersistedBool
} from '../persistedBool';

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

export class GameScene extends Phaser.Scene {
  // Engine - fonte de verdade do jogo
  private session: EngineSession | null = null;

  // Estado da cena
  private isWaitingForRun = true;
  private isGameOver = false;
  private isPaused = false;
  private tickAccumulator = 0;

  // Background
  private stars!: Phaser.GameObjects.TileSprite;

  // Player
  private playerSprite!: Phaser.GameObjects.Image;
  private shieldCircle!: Phaser.GameObjects.Arc;

  // Pools de entidades - sincronizados com engine IDs a cada frame
  private enemyPool: SpritePool = new Map();
  private playerBulletPool: SpritePool = new Map();
  private enemyBulletPool: SpritePool = new Map();
  private powerUpPool: SpritePool = new Map();

  // HUD
  private hudScore!: Phaser.GameObjects.Text;
  private hudLives!: Phaser.GameObjects.Text;
  private hudTime!: Phaser.GameObjects.Text;
  private hudStatus!: Phaser.GameObjects.Text;
  private pauseBtn!: Phaser.GameObjects.Text;
  private bossBarFrame!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private statusBadge?: Phaser.GameObjects.Text;
  private fpsText?: Phaser.GameObjects.Text;
  private showFps = false;
  private fpsAccumulator = 0;
  private lastFpsValue = -1;
  private hudSecondRowY = 0;
  private lastHudScore = -1;
  private lastHudLives = -1;
  private lastHudStatus = '';
  private lastHudTimeBucket = -1;

  // Pause overlay
  private pauseOverlay?: Phaser.GameObjects.Container;
  private pauseMuteLabel?: Phaser.GameObjects.Text;
  private pauseHitboxLabel?: Phaser.GameObjects.Text;
  private pauseFpsLabel?: Phaser.GameObjects.Text;

  // Debug collision
  private showCollisionDebug = false;
  private debugGraphics?: Phaser.GameObjects.Graphics;
  private lastFrame?: EngineFrame;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  // Virtual joystick (mobile)
  private joystickBase?: Phaser.GameObjects.Image;
  private joystickKnob?: Phaser.GameObjects.Arc;
  private joystickPointerId: number | null = null;
  private joystickActive = false;
  private joystickOrigin = new Phaser.Math.Vector2();
  private joystickVector = new Phaser.Math.Vector2();
  private joystickRadius = 0;
  private joystickDeadzone = 0;

  // Dados da run
  private runMeta: StartRunResponse | null = null;

  // UI transiente (loading / erro)
  private loadingText?: Phaser.GameObjects.Text;
  private errorText?: Phaser.GameObjects.Text;
  private retryZone?: Phaser.GameObjects.Zone;
  private retryText?: Phaser.GameObjects.Text;
  private retryBg?: Phaser.GameObjects.Graphics;

  // Visibility handler (armazenado para poder remover no shutdown)
  private onVisibilityChange = () => {
    if (document.hidden && !this.isPaused && !this.isGameOver && !this.isWaitingForRun) {
      this.togglePause();
    }
  };

  private onJoystickDown = (pointer: Phaser.Input.Pointer) => {
    if (this.isPaused || this.isGameOver || this.isWaitingForRun) return;
    if (this.joystickActive) return;

    const x = pointer.worldX;
    const y = pointer.worldY;

    if (this.pauseBtn) {
      const bounds = this.pauseBtn.getBounds();
      if (bounds.contains(x, y)) return;
    }

    this.joystickActive = true;
    this.joystickPointerId = pointer.id;
    this.joystickOrigin.set(x, y);
    this.joystickVector.set(0, 0);

    this.joystickBase?.setPosition(x, y).setVisible(true);
    this.joystickKnob?.setPosition(x, y).setVisible(true);
  };

  private onJoystickMove = (pointer: Phaser.Input.Pointer) => {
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
  };

  private onJoystickUp = (pointer: Phaser.Input.Pointer) => {
    if (!this.joystickActive || pointer.id !== this.joystickPointerId) return;
    this.resetJoystick();
  };

  constructor() {
    super('game');
  }

  create() {
    this.isWaitingForRun = true;
    this.isGameOver = false;
    this.isPaused = false;
    this.tickAccumulator = 0;
    this.session = null;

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

    // Limpa pools de uma run anterior
    this.enemyPool.clear();
    this.playerBulletPool.clear();
    this.enemyBulletPool.clear();
    this.powerUpPool.clear();

    // Background
    this.stars = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.92)
      .setDepth(0);

    // Shield visual (circulo em volta do jogador)
    this.shieldCircle = this.add
      .circle(0, 0, 34, 0x4488ff, 0.28)
      .setDepth(9)
      .setVisible(false);

    // Player sprite
    this.playerSprite = this.add
      .image(PLAYER_START_X, PLAYER_START_Y, 'player')
      .setDepth(10)
      .setScale(2.0);

    // HUD
    this.createHud();
    this.debugGraphics = this.add.graphics().setDepth(25).setVisible(this.showCollisionDebug);

    // Input
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.setupVirtualJoystick();

    // Pause via spacebar
    this.input.keyboard!.on('keydown-SPACE', (event: KeyboardEvent) => {
      event.preventDefault();
      this.togglePause();
    });

    // Auto-pause on page hide
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.input.off('pointerdown', this.onJoystickDown);
      this.input.off('pointermove', this.onJoystickMove);
      this.input.off('pointerup', this.onJoystickUp);
      this.input.off('pointerupoutside', this.onJoystickUp);
    });

    // Expõe pause/resume para o host externo (ex: StandaloneApp)
    this.registry.set('__hostPause', () => {
      if (!this.isPaused && !this.isGameOver && !this.isWaitingForRun) this.togglePause();
    });
    this.registry.set('__hostResume', () => {
      if (this.isPaused) this.togglePause();
    });

    // Inicia run via API
    this.showLoadingState('Iniciando run...');
    void this.beginRun();
  }

  private async beginRun() {
    const isOffline = this.registry.get('__offline') === true;
    try {
      if (isOffline) {
        const seed = (Math.random() * 0xffffffff >>> 0).toString(16).padStart(8, '0');
        this.runMeta = {
          runId: `offline-${seed}`,
          seed,
          engineVersion: ENGINE_VERSION,
          tickRate: TICK_RATE,
          config: { tickRate: TICK_RATE, worldWidth: WORLD_W, worldHeight: WORLD_H, playerLives: PLAYER_LIVES },
          submitToken: '',
          startedAt: new Date().toISOString()
        };
      } else {
        this.runMeta = await startRun();
      }

      const ctx: RunContext = {
        runId: this.runMeta.runId,
        seed: this.runMeta.seed,
        engineVersion: this.runMeta.engineVersion,
        config: this.runMeta.config
      };

      this.session = createEngineSession(ctx);

      this.isWaitingForRun = false;
      this.isGameOver = false;

      this.hideTransientUi();
      this.playMusic();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao iniciar a run.';
      this.showErrorState(message);
    }
  }

  update(_time: number, delta: number) {
    const safeDelta = Math.min(delta, 250);
    this.updateFpsDisplay(safeDelta);
    const starSpeedPerSec = 84; // 1.4 px/frame @ 60fps
    if (!this.isPaused) {
      this.stars.tilePositionY -= (safeDelta / 1000) * starSpeedPerSec;
    }

    if (this.isWaitingForRun || this.isGameOver || !this.session || this.isPaused) {
      this.tickAccumulator = 0;
      return;
    }

    const tickRate = this.runMeta?.tickRate ?? TICK_RATE;
    const msPerTick = 1000 / tickRate;
    this.tickAccumulator += safeDelta;

    const buttons = this.readButtons();
    const maxSteps = 5;
    let steps = 0;
    let frame: EngineFrame | null = null;

    while (this.tickAccumulator >= msPerTick && steps < maxSteps) {
      frame = this.session.step(buttons);
      this.tickAccumulator -= msPerTick;
      steps += 1;

      for (const ev of frame.events) {
        this.handleEvent(ev);
      }

      if (frame.endReason !== EndReason.Running) {
        this.isGameOver = true;
        break;
      }
    }

    if (frame) {
      this.renderFrame(frame);
      if (this.isGameOver) {
        this.doGameOver(frame);
      }
    }

    if (steps === maxSteps && this.tickAccumulator >= msPerTick) {
      // Evita acumular atraso infinito se o frame time estiver ruim.
      this.tickAccumulator = 0;
    }
  }

  // Pause

  private togglePause() {
    if (this.isGameOver || this.isWaitingForRun) return;

    this.isPaused = !this.isPaused;
    this.pauseBtn.setText(this.isPaused ? '▶' : '⏸');
    if (this.isPaused) this.resetJoystick();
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

    // Triangle play button drawn as polygon
    const triSize = uiPx(22);
    const triX = cx + uiPx(5); // slight optical offset for centering
    const triangle = this.add.graphics().setDepth(41);
    triangle.fillStyle(0xb8de6b, 1);
    triangle.fillTriangle(
      triX - triSize * 0.5, cy - triSize,
      triX - triSize * 0.5, cy + triSize,
      triX + triSize,       cy
    );

    // Invisible hit zone over the circle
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

    const fpsBtn = makeButton(
      btnStartY + (uiPx(38) + btnGap) * 2,
      fpsLabel,
      () => {
        this.showFps = !this.showFps;
        this.registry.set('__showFps', this.showFps);
        writePersistedBool(LS_FPS_KEY, this.showFps);
        if (this.fpsText) {
          this.fpsText.setVisible(this.showFps);
          if (this.showFps) this.positionFpsText();
        }
        this.updatePauseOverlayLabels();
      }
    );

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

  // Input

  private setupVirtualJoystick() {
    const baseSize = uiPx(110);
    this.joystickRadius = uiPx(46);
    this.joystickDeadzone = uiPx(10);

    this.joystickBase = this.add
      .image(0, 0, 'joystick')
      .setDisplaySize(baseSize, baseSize)
      .setAlpha(0.7)
      .setDepth(23)
      .setVisible(false);

    this.joystickKnob = this.add
      .circle(0, 0, uiPx(14), 0xffffff, 0.75)
      .setStrokeStyle(2, 0xb8de6b, 0.8)
      .setDepth(24)
      .setVisible(false);

    this.input.on('pointerdown', this.onJoystickDown);
    this.input.on('pointermove', this.onJoystickMove);
    this.input.on('pointerup', this.onJoystickUp);
    this.input.on('pointerupoutside', this.onJoystickUp);
  }

  private resetJoystick() {
    this.joystickActive = false;
    this.joystickPointerId = null;
    this.joystickVector.set(0, 0);
    this.joystickBase?.setVisible(false);
    this.joystickKnob?.setVisible(false);
  }

  private readButtons(): number {
    let b = 0;
    if (this.cursors.left.isDown)  b |= InputBits.Left;
    if (this.cursors.right.isDown) b |= InputBits.Right;
    if (this.cursors.up.isDown)    b |= InputBits.Up;
    if (this.cursors.down.isDown)  b |= InputBits.Down;
    if (this.joystickActive) {
      const dx = this.joystickVector.x;
      const dy = this.joystickVector.y;
      const dz = this.joystickDeadzone;
      if (dx > dz)  b |= InputBits.Right;
      if (dx < -dz) b |= InputBits.Left;
      if (dy > dz)  b |= InputBits.Down;
      if (dy < -dz) b |= InputBits.Up;
    }
    return b;
  }

  private anim_movPlayer(tick: number, currentX: number, lastX: number) {
    this.playerSprite.flipX = false;
    if (currentX > lastX) {
      // Nave indo para a direita
      this.playerSprite.flipX = true;
      this.playerSprite.setTexture('player_moving_h'); 
    } 
    else if (currentX < lastX) {
      // Nave indo para a esquerda
      this.playerSprite.setTexture('player_moving_h');
    } 
    else {
      // Nave parada (idle normal com o fogo animado)
      const frameIndex = (Math.floor(tick / 8) % 3) + 1; 
      this.playerSprite.setTexture(`player_${frameIndex}`);
    }
}

  // Rendering
  private renderFrame(frame: EngineFrame) {
    // this.lastFrame = frame;
    // this.anim_movPlayer(0.7*frame.tick);
    const lastX = this.playerSprite.x;
    this.anim_movPlayer(0.7*frame.tick, frame.player.x, lastX);

    // Player
    this.playerSprite.setPosition(frame.player.x, frame.player.y);
    this.shieldCircle
      .setPosition(frame.player.x, frame.player.y)
      .setVisible(frame.player.shieldActive);

    // Flash de invencibilidade - alterna alpha a cada 4 ticks
    this.playerSprite.setAlpha(
      frame.player.invincible && frame.tick % 8 < 4 ? 0.35 : 1
    );

    // Entidades - sincroniza pools com IDs da engine
    // ----------------------enemy------------------------//
    syncPool(this, this.enemyPool, frame.enemies, (e) => enemyTexture(frame.tick, e.kind), 8);
    for (const e of frame.enemies) {
      const sprite = this.enemyPool.get(e.id);
      if (!sprite) continue;
      sprite.setTexture(enemyTexture(frame.tick, e.kind));
      if (e.kind === EnemyKind.Fighter) {
        sprite.setScale(0.6);
      }
    }
    // --------------------------------------------------//
    
    syncPool(this, this.playerBulletPool, frame.playerBullets, 'playerBullet', 7);
    syncPool(this, this.enemyBulletPool, frame.enemyBullets, 'enemyBullet', 7);
    syncPool(this, this.powerUpPool, frame.powerUps, (p) => powerUpTexture(p.kind), 8);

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

    const tickRate = this.runMeta?.tickRate ?? TICK_RATE;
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
      this.bossBarFill.width =
        (GAME_WIDTH - 40) * Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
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

    // Player
    draw(frame.player.x, frame.player.y, PLAYER_R, 0x8db34b, 0.9);

    // Enemies
    for (const e of frame.enemies) {
      draw(e.x, e.y, enemyR(e.kind), 0xff8ed8, 0.8);
    }

    // Player bullets
    for (const b of frame.playerBullets) {
      draw(b.x, b.y, EBULLET_R, 0xb8de6b, 0.7);
    }

    // Enemy bullets
    for (const b of frame.enemyBullets) {
      draw(b.x, b.y, EBULLET_R, 0xff6b6b, 0.7);
    }

    // Power-ups
    for (const p of frame.powerUps) {
      draw(p.x, p.y, POWERUP_R, 0x8db34b, 0.55);
    }
  }

  //Eventos - sons e efeitos visuais

  preload() {
    // Carrega cada frame dando uma chave (key) e o caminho
    //Animação movendo
    this.load.svg('player_0', '/assets/sprites/animations/player/player_0.svg');
    this.load.svg('player_1', '/assets/sprites/animations/player/player_1.svg');
    this.load.svg('player_2', '/assets/sprites/animations/player/player_2.svg');
    this.load.svg('player_3', '/assets/sprites/animations/player/player_3.svg');
    //movendo horizontalmente
    this.load.svg('player_moving_h', '/assets/sprites/player_moving_h.svg');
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
        const circle = this.add.circle(ev.x, ev.y, r, 0xff83cf, 0.8).setDepth(20);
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

  // Fim de jogo

  private doGameOver(frame: EngineFrame) {
    this.sound.get('bgm')?.stop();
    this.resetJoystick();

    if (!this.runMeta || !this.session) {
      this.scene.start('start');
      return;
    }

    const tickRate = this.runMeta.tickRate || 60;
    const endReason =
      frame.endReason === EndReason.Death ? EndReason.Death
      : frame.endReason === EndReason.Timeout ? EndReason.Timeout
      : EndReason.Finished;
    const isOffline = this.registry.get('__offline') === true;

    const data: GameOverData = {
      score: Math.floor(frame.score),
      duration: Math.max(1, Math.floor(this.session.getTick() / tickRate)),
      runId: this.runMeta.runId,
      submitToken: this.runMeta.submitToken,
      inputs: this.session.getInputLog(),
      finalTick: this.session.getTick(),
      endReason
    };

    if (isOffline) {
      saveOfflineReplay({
        id: this.runMeta.runId,
        createdAt: new Date().toISOString(),
        runId: this.runMeta.runId,
        seed: this.runMeta.seed,
        engineVersion: this.runMeta.engineVersion,
        config: this.runMeta.config,
        inputs: data.inputs,
        finalTick: data.finalTick,
        score: data.score,
        duration: data.duration,
        endReason: data.endReason
      });
    }

    const hostOnGameOver = this.registry.get('__hostOnGameOver') as
      | ((payload: GameOverData) => void)
      | undefined;

    if (hostOnGameOver) {
      hostOnGameOver(data);
      return;
    }

    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('gameover', data);
    });
  }

  // HUD

  private createHud() {
    const sidePad = uiPx(24);
    const topY = uiPx(24);
    const secondRowY = uiPx(54);
    const panelY = uiPx(50);
    const panelH = uiPx(70);
    const pauseY = uiPx(36);
    const bossBarY = uiPx(98);
    const bossBarW = GAME_WIDTH - sidePad * 2;
    this.hudSecondRowY = secondRowY;

    const S: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial',
      fontSize: uiFont(18),
      color: '#f0f7e4',
      fontStyle: 'bold'
    };

    this.add
      .rectangle(GAME_WIDTH / 2, panelY, GAME_WIDTH - sidePad, panelH, 0x0b1426, 0.72)
      .setStrokeStyle(1, 0x8db34b, 0.3)
      .setDepth(20);

    this.hudScore = this.add.text(sidePad, topY, 'Score: 0', S).setDepth(21);
    this.hudLives = this.add
      .text(sidePad, secondRowY, 'Vidas: 3', { ...S, fontSize: uiFont(14) })
      .setDepth(21);
    this.hudTime = this.add
      .text(GAME_WIDTH - sidePad, topY, 'Tempo: 00:00:000', {
        ...S,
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

    if (this.registry.get('__offline') === true) {
      this.statusBadge = this.add
        .text(GAME_WIDTH / 2, secondRowY, 'OFFLINE', {
          fontFamily: 'Arial',
          fontSize: uiFont(11),
          fontStyle: 'bold',
          color: '#ff9944'
        })
        .setOrigin(0.5, 0)
        .setDepth(22);
    }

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
  }

  // UI transiente (loading / erro)

  private showLoadingState(message: string) {
    this.hideTransientUi();
    this.loadingText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message, {
        fontFamily: 'Arial',
        fontSize: uiFont(18),
        color: '#ddecc8'
      })
      .setOrigin(0.5)
      .setDepth(50);
  }

  private showErrorState(message: string) {
    this.hideTransientUi();

    this.errorText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 28, message, {
        fontFamily: 'Arial',
        fontSize: uiFont(15),
        color: '#ff8a8a',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - uiPx(80) }
      })
      .setOrigin(0.5)
      .setDepth(50);

    const retryW = uiPx(164);
    const retryH = uiPx(48);
    const retryY = GAME_HEIGHT / 2 + uiPx(34);

    this.retryBg = this.add.graphics().setDepth(50);
    this.retryBg.fillStyle(0x7aa23c, 1);
    this.retryBg.fillRoundedRect(
      GAME_WIDTH / 2 - retryW / 2,
      retryY - retryH / 2,
      retryW,
      retryH,
      999
    );

    this.retryText = this.add
      .text(GAME_WIDTH / 2, retryY, 'Tentar novamente', {
        fontFamily: 'Arial',
        fontSize: uiFont(15),
        fontStyle: 'bold',
        color: '#07110c'
      })
      .setOrigin(0.5)
      .setDepth(51);

    this.retryZone = this.add
      .zone(GAME_WIDTH / 2, retryY, retryW, retryH)
      .setInteractive({ useHandCursor: true })
      .setDepth(52);

    this.retryZone.on('pointerup', () => {
      void this.beginRun();
    });
  }

  private hideTransientUi() {
    this.loadingText?.destroy();
    this.errorText?.destroy();
    this.retryText?.destroy();
    this.retryBg?.destroy();
    this.retryZone?.destroy();

    this.loadingText = undefined;
    this.errorText = undefined;
    this.retryText = undefined;
    this.retryBg = undefined;
    this.retryZone = undefined;
  }

  private playMusic() {
    if (!this.sound.get('bgm')) {
      this.sound.add('bgm', { loop: true, volume: 0.22 });
    }
    const bgm = this.sound.get('bgm');
    if (bgm && !bgm.isPlaying) bgm.play();
  }
}
