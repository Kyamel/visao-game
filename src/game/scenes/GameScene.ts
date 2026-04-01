// $lib/game/scenes/GameScene.ts
//
// Renderer puro da engine determinística.
// TODA a lógica de jogo (colisões, spawns, score, power-ups, boss) está em step.ts.
// GameScene lê o teclado, avança a engine, e renderiza o EngineFrame resultante.

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, STARFIELD_SPEED } from '../config';
import { createEngineSession } from '$lib/engine/session';
import { InputBits, EnemyKind, EngineEventKind, EndReason } from '$lib/engine/types';
import type { EngineSession } from '$lib/engine/session';
import type { EngineFrame, EngineEvent, RunContext } from '$lib/engine/types';
import {
  ENGINE_VERSION,
  TICK_RATE,
  WORLD_W,
  WORLD_H,
  PLAYER_LIVES,
  PLAYER_R,
  FIGHTER_R,
  ASTEROID_R,
  BOSS_R,
  EBULLET_R,
  POWERUP_R
} from '$lib/engine/constants';
import type { StartRunResponse, GameOverData } from '../types';
import { startRun } from '../api/runClient';
import { BulletRenderer } from '../entities/BulletRenderer';
import { PowerUpRenderer } from '../entities/PowerUpRenderer';
import { uiFont, uiPx } from '../ui/metrics';
import { saveOfflineReplay } from '../stores/offlineReplayStore';
import { PlayerRenderer } from '../entities/PlayerRenderer';
import { FighterRenderer } from '../entities/enemies/FighterRenderer';
import { AsteroidRenderer } from '../entities/enemies/AsteroidRenderer';
import { BossRenderer } from '../entities/enemies/BossRenderer';
import type { HudScene } from './HudScene';
import type { PauseScene } from './PauseScene';
import {
  readPersistedBoolAsync,
  readPersistedBoolSync,
  writePersistedBool
} from '../stores/persistedBool';

const LS_DEBUG_KEY = 'vj_debug_collision';
const LS_FPS_KEY = 'vj_show_fps';
const LS_MUSIC_VOL_KEY = 'vj_music_volume';
const LS_SFX_VOL_KEY = 'vj_sfx_volume';

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function readStoredVolume(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed = Number.parseFloat(raw);
    if (Number.isNaN(parsed)) return fallback;
    return clamp01(parsed);
  } catch (err) {
    console.warn(`Nao foi possivel ler volume salvo (${key}).`, err);
    return fallback;
  }
}

function writeStoredVolume(key: string, value: number) {
  try {
    localStorage.setItem(key, String(clamp01(value)));
  } catch (err) {
    console.warn(`Nao foi possivel salvar volume (${key}).`, err);
  }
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
  private playerRenderer!: PlayerRenderer;

  // Pools de entidades - sincronizados com engine IDs a cada frame
  private playerBulletRenderer!: BulletRenderer;
  private enemyBulletRenderer!: BulletRenderer;
  private enemyFastBulletRenderer!: BulletRenderer;
  private powerUpRenderer!: PowerUpRenderer;

  // Enemy renderers
  private fighterRenderer!: FighterRenderer;
  private asteroidRenderer!: AsteroidRenderer;
  private bossRenderer!: BossRenderer;

  // HUD
  private hudScene?: HudScene;
  private showFps = false;

  // Debug collision
  private showCollisionDebug = false;
  private debugGraphics?: Phaser.GameObjects.Graphics;
  private lastFrame?: EngineFrame;
  private musicVolume = 0.22;
  private sfxVolume = 1;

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

    if (this.hudScene?.isOverPauseButton(x, y)) return;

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
    this.sound.mute = false;
    if (this.scene.isActive('pause')) this.scene.stop('pause');
    if (this.scene.isActive('hud')) this.scene.stop('hud');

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
      this.getPauseScene()?.refreshLabels();
    };

    const applyFps = (value: boolean) => {
      this.showFps = value;
      this.registry.set('__showFps', value);
      this.hudScene?.setShowFps(this.showFps);
      this.getPauseScene()?.refreshLabels();
    };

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

    this.musicVolume = readStoredVolume(LS_MUSIC_VOL_KEY, this.musicVolume);
    this.sfxVolume = readStoredVolume(LS_SFX_VOL_KEY, this.sfxVolume);

    // Renderers
    this.playerBulletRenderer = new BulletRenderer({ texture: 'playerBullet' });
    this.enemyBulletRenderer = new BulletRenderer({
      texture: 'enemyBullet',
      rotateToMovement: true
    });
    this.enemyFastBulletRenderer = new BulletRenderer({
      texture: 'enemyBulletFast',
      rotateToMovement: true,
      scale: 0.55
    });
    this.powerUpRenderer = new PowerUpRenderer();

    // Background
    this.stars = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.92)
      .setDepth(0);

    // Renderers
    this.playerRenderer = new PlayerRenderer(this);
    this.fighterRenderer = new FighterRenderer();
    this.asteroidRenderer = new AsteroidRenderer();
    this.bossRenderer = new BossRenderer();

    // HUD
    const hudMode = this.registry.get('__offline') === true ? 'offline' : 'game';
    this.scene.launch('hud', {
      mode: hudMode,
      showFps: this.showFps,
      onPauseToggle: () => this.togglePause()
    });
    this.hudScene = this.scene.get('hud') as HudScene;
    this.scene.bringToTop('hud');
    this.hudScene.setPaused(this.isPaused);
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
      if (this.scene.isActive('pause')) this.scene.stop('pause');
      if (this.scene.isActive('hud')) this.scene.stop('hud');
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
    if (!this.isPaused) {
      this.stars.tilePositionY -= (safeDelta / 1000) * STARFIELD_SPEED;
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
    this.hudScene?.setPaused(this.isPaused);
    if (this.isPaused) this.resetJoystick();
    if (this.isPaused) this.tickAccumulator = 0;

    const bgm = this.sound.get('bgm');

    if (this.isPaused) {
      if (bgm?.isPlaying) bgm.pause();
      this.scene.launch('pause', {
        getFlags: () => ({
          showCollisionDebug: this.showCollisionDebug,
          showFps: this.showFps,
          musicVolume: this.musicVolume,
          sfxVolume: this.sfxVolume
        }),
        onTogglePause: () => this.togglePause(),
        onToggleCollision: () => {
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
          this.getPauseScene()?.refreshLabels();
        },
        onToggleFps: () => {
          this.showFps = !this.showFps;
          this.registry.set('__showFps', this.showFps);
          writePersistedBool(LS_FPS_KEY, this.showFps);
          this.hudScene?.setShowFps(this.showFps);
          this.getPauseScene()?.refreshLabels();
        },
        onSetMusicVolume: (value: number) => {
          this.setMusicVolume(value);
          this.getPauseScene()?.refreshLabels();
        },
        onSetSfxVolume: (value: number) => {
          this.setSfxVolume(value);
          this.getPauseScene()?.refreshLabels();
        }
      });
      this.scene.bringToTop('pause');
    } else {
      if (bgm && !bgm.isPlaying) bgm.resume();
      if (this.scene.isActive('pause')) {
        this.scene.stop('pause');
      }
    }
  }

  private getPauseScene(): PauseScene | null {
    const scene = this.scene.get('pause') as PauseScene | undefined;
    return scene ?? null;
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

  // Rendering
  private renderFrame(frame: EngineFrame) {
    this.lastFrame = frame;
    this.playerRenderer.update(frame.player, frame.tick);

    // Entidades - sincroniza pools com IDs da engine
    this.fighterRenderer.sync(this, frame.enemies, frame.tick);
    this.asteroidRenderer.sync(this, frame.enemies, frame.tick);
    this.bossRenderer.sync(this, frame.enemies, frame.tick);

    this.playerBulletRenderer.sync(this, frame.playerBullets);
    const enemyFast = frame.enemyBullets.filter((b) => b.fast);
    const enemyNormal = frame.enemyBullets.filter((b) => !b.fast);
    this.enemyBulletRenderer.sync(this, enemyNormal);
    this.enemyFastBulletRenderer.sync(this, enemyFast);
    this.powerUpRenderer.sync(this, frame.powerUps);

    // HUD
    const buffs: string[] = [];
    if (frame.player.shieldActive) buffs.push('escudo');
    if (frame.player.doubleFireActive) buffs.push('tiro 2×');
    if (frame.player.doubleScoreActive) buffs.push('score 2×');
    const status = `Buffs: ${buffs.length ? buffs.join(' · ') : '—'}`;
    const boss = frame.enemies.find((e) => e.kind === EnemyKind.Boss);
    const tickRate = this.runMeta?.tickRate ?? TICK_RATE;
    this.hudScene?.updateHud({
      score: Math.floor(frame.score),
      lives: frame.player.lives,
      tick: frame.tick,
      tickRate,
      status,
      boss: boss ? { hp: boss.hp, maxHp: boss.maxHp } : null
    });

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

  private handleEvent(ev: EngineEvent) {
    switch (ev.kind) {
      case EngineEventKind.Shot:
        if (ev.source === 'enemy') {
          const key = ev.fast ? 'enemyShootFast' : 'enemyShoot';
          const base = ev.fast ? 0.22 : 0.16;
          this.sound.play(key, { volume: base * this.sfxVolume });
        } else {
          this.sound.play('shoot', { volume: 0.12 * this.sfxVolume });
        }
        break;

      case EngineEventKind.PlayerHit:
        this.sound.play('hit', { volume: 0.22 * this.sfxVolume });
        this.cameras.main.shake(90, 0.007);
        break;

      case EngineEventKind.EnemyHit:
        if (ev.enemyKind === EnemyKind.Asteroid) {
          this.sound.play('meteorHit', { volume: 0.2 * this.sfxVolume });
        }
        break;

      case EngineEventKind.EnemyDestroyed: {
        if (ev.enemyKind === EnemyKind.Asteroid) {
          this.sound.play('meteorExplode', { volume: 0.3 * this.sfxVolume });
        } else {
          const base = ev.enemyKind === EnemyKind.Boss ? 0.38 : 0.22;
          this.sound.play('explosion', { volume: base * this.sfxVolume });
        }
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
        this.sound.play('pickup', { volume: 0.2 * this.sfxVolume });
        break;

      case EngineEventKind.BossSpawned:
        this.sound.play('boss', { volume: 0.24 * this.sfxVolume });
        break;
    }
  }

  // Fim de jogo

  private doGameOver(frame: EngineFrame) {
    this.sound.get('bgm')?.stop();
    this.resetJoystick();
    if (this.scene.isActive('pause')) this.scene.stop('pause');
    if (this.scene.isActive('hud')) this.scene.stop('hud');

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
      this.sound.add('bgm', { loop: true, volume: this.musicVolume });
    }
    const bgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >('bgm');
    if (bgm) bgm.volume = this.musicVolume;
    if (bgm && !bgm.isPlaying) bgm.play();
  }

  private setMusicVolume(value: number) {
    this.musicVolume = clamp01(value);
    const bgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >('bgm');
    if (bgm) bgm.volume = this.musicVolume;
    writeStoredVolume(LS_MUSIC_VOL_KEY, this.musicVolume);
  }

  private setSfxVolume(value: number) {
    this.sfxVolume = clamp01(value);
    writeStoredVolume(LS_SFX_VOL_KEY, this.sfxVolume);
  }
}
