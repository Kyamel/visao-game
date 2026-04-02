// $lib/game/scenes/ReplayScene.ts
//
// Renderiza um replay determinístico usando a engine canônica.
// Phaser é apenas o renderer — toda a lógica vem da engine.
// Os frames são pré-simulados em create() e avançados a 60 ticks/s em update().

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, STARFIELD_SPEED } from '../config';
import { createReplaySession } from '$lib/engine/replay';
import {
  TICK_RATE,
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
import { BulletRenderer } from '../entities/BulletRenderer';
import { PowerUpRenderer } from '../entities/PowerUpRenderer';
import { uiFont, uiPx } from '../ui/metrics';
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

const MAX_FRAME_DELTA_MS = 250;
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

export class ReplayScene extends Phaser.Scene {
  private frames: EngineFrame[] = [];
  private frameIdx = 0;
  private tickAccumulator = 0;
  private endShown = false;
  private isPaused = false;

  private stars!: Phaser.GameObjects.TileSprite;
  private playerRenderer!: PlayerRenderer;
  private debugGraphics?: Phaser.GameObjects.Graphics;
  private showCollisionDebug = false;
  private lastFrame?: EngineFrame;
  private showFps = false;
  private hudScene?: HudScene;
  private musicVolume = 0.22;
  private sfxVolume = 1;

  private playerBulletRenderer!: BulletRenderer;
  private enemyBulletRenderer!: BulletRenderer;
  private enemyFastBulletRenderer!: BulletRenderer;
  private powerUpRenderer!: PowerUpRenderer;

  private fighterRenderer!: FighterRenderer;
  private asteroidRenderer!: AsteroidRenderer;
  private bossRenderer!: BossRenderer;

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
    if (this.scene.isActive('pause')) this.scene.stop('pause');
    if (this.scene.isActive('hud')) this.scene.stop('hud');
    this.sound.mute = false;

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
    this.scene.launch('hud', {
      mode: 'replay',
      showFps: this.showFps,
      onPauseToggle: () => this.togglePause()
    });
    this.hudScene = this.scene.get('hud') as HudScene;
    this.scene.bringToTop('hud');
    this.hudScene.setPaused(this.isPaused);

    this.debugGraphics = this.add.graphics().setDepth(25).setVisible(this.showCollisionDebug);
    this.input.keyboard?.on('keydown-SPACE', this.onPauseKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-SPACE', this.onPauseKey);
      if (this.scene.isActive('pause')) this.scene.stop('pause');
      if (this.scene.isActive('hud')) this.scene.stop('hud');
    });

    this.playMusic();
  }

  update(_time: number, delta: number) {
    const safeDelta = Math.min(delta, MAX_FRAME_DELTA_MS);
    if (!this.isPaused) {
      this.stars.tilePositionY -= (safeDelta / 1000) * STARFIELD_SPEED;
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
    let frame: EngineFrame | null = null;

    while (this.tickAccumulator >= msPerTick && steps < maxSteps) {
      if (this.frameIdx >= this.frames.length) break;
      frame = this.frames[this.frameIdx++];
      for (const ev of frame.events) {
        this.handleEvent(ev);
      }
      this.tickAccumulator -= msPerTick;
      steps += 1;
    }

    if (frame) {
      this.renderFrame(frame, false);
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

  private renderFrame(frame: EngineFrame, handleEvents = true) {
    this.lastFrame = frame;
    this.playerRenderer.update(frame.player, frame.tick);

    // Entities
    this.fighterRenderer.sync(this, frame.enemies, frame.tick);
    this.asteroidRenderer.sync(this, frame.enemies, frame.tick);
    this.bossRenderer.sync(this, frame.enemies, frame.tick);
    this.playerBulletRenderer.sync(this, frame.playerBullets);
    const enemyFast = frame.enemyBullets.filter((b) => b.fast);
    const enemyNormal = frame.enemyBullets.filter((b) => !b.fast);
    this.enemyBulletRenderer.sync(this, enemyNormal);
    this.enemyFastBulletRenderer.sync(this, enemyFast);
    this.powerUpRenderer.sync(this, frame.powerUps);

    if (handleEvents) {
      for (const ev of frame.events) {
        this.handleEvent(ev);
      }
    }

    // HUD
    const buffs: string[] = [];
    if (frame.player.shieldActive) buffs.push('escudo');
    if (frame.player.doubleFireActive) buffs.push('tiro 2×');
    if (frame.player.doubleScoreActive) buffs.push('score 2×');
    const status = `Buffs: ${buffs.length ? buffs.join(' · ') : '—'}`;
    const boss = frame.enemies.find((e) => e.kind === EnemyKind.Boss);
    const tickRate = this.replayData.config?.tickRate ?? TICK_RATE;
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

  private showReplayEnd() {
    this.sound.get('bgm')?.stop();
    if (this.scene.isActive('pause')) this.scene.stop('pause');
    if (this.scene.isActive('hud')) this.scene.stop('hud');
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
    this.hudScene?.setPaused(this.isPaused);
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
        this.sound.play('pickup', { volume: 0.2 * this.sfxVolume });
        break;

      case EngineEventKind.BossSpawned:
        this.sound.play('boss', { volume: 0.24 * this.sfxVolume });
        break;
    }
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
