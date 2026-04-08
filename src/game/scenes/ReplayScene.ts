// $lib/game/scenes/ReplayScene.ts
//
// Renderiza um replay determinístico usando a engine canônica.
// Phaser é apenas o renderer — toda a lógica vem da engine.
// A simulação avança em tempo real e renderiza o frame atual.

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { resolveEngineDefinition } from '$lib/engine/registry';
import { TICK_RATE, KAMIKAZE_AIM_TICKS, KAMIKAZE_LOCK_TICKS } from '$lib/engine/constants';
import { AudioKey } from '../enums';
import { EnemyKind, EngineEventKind } from '$lib/engine/types';
import type { EngineFrame, EngineEvent } from '$lib/engine/types';
import type { ReplayData } from '../types';
import { uiFont, uiPx } from '../ui';
import type { EngineDefinition } from '$lib/engine/registry';
import type { ReplaySession } from '$lib/engine/registry';
import type { HudScene } from './HudScene';
import type { PauseScene } from './PauseScene';
import type { WorldScene } from './WorldScene';
import {
  readPersistedBoolAsync,
  readPersistedBoolSync,
  readPersistedNumberSync,
  writePersistedBool,
  writePersistedNumber
} from '../stores/gameStore';
import { formatScore } from '$lib/client/format';

const MAX_FRAME_DELTA_MS = 250;
const LS_DEBUG_KEY = 'vj_debug_collision';
const LS_FPS_KEY = 'vj_show_fps';
const LS_MUSIC_VOL_KEY = 'vj_music_volume';
const LS_SFX_VOL_KEY = 'vj_sfx_volume';

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export class ReplayScene extends Phaser.Scene {
  private session?: ReplaySession;
  private engineDef?: EngineDefinition;
  private tickAccumulator = 0;
  private endShown = false;
  private endScreenObjects: Phaser.GameObjects.GameObject[] = [];
  private isPaused = false;
  private kamikazeChargeSound?: Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound | Phaser.Sound.NoAudioSound;
  private kamikazeChargeTween?: Phaser.Tweens.Tween;

  private worldScene?: WorldScene;
  private showCollisionDebug = false;
  private showFps = false;
  private hudScene?: HudScene;
  private musicVolume = 0.22;
  private sfxVolume = 1;

  private replayData!: ReplayData;
  private onPauseKey = (event: KeyboardEvent) => {
    event.preventDefault();
    this.togglePause();
  };
  private onReplayHotkey = (event: KeyboardEvent) => {
    if (!this.scene.isActive()) return;
    if (this.isEditableTarget(event.target)) return;
    if (event.repeat) return;

    if (event.code === 'KeyA') {
      event.preventDefault();
      this.skipSeconds(-10);
    } else if (event.code === 'KeyD') {
      event.preventDefault();
      this.skipSeconds(10);
    }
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
      this.worldScene?.setCollisionDebug(this.showCollisionDebug);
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

    this.musicVolume = clamp01(readPersistedNumberSync(LS_MUSIC_VOL_KEY, this.musicVolume));
    this.sfxVolume = clamp01(readPersistedNumberSync(LS_SFX_VOL_KEY, this.sfxVolume));

    // Sessão de replay (streaming)
    const engine = resolveEngineDefinition(this.replayData.engineVersion);
    if (!engine || !engine.replaySupported) {
      this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Replay indisponível para esta versão da engine.', {
        fontSize: uiFont(18),
        color: '#f4efe5',
        align: 'center'
      }).setOrigin(0.5);
      return;
    }

    this.engineDef = engine;
    this.session = engine.createReplaySession(
      {
        runId: this.replayData.runId,
        seed: this.replayData.seed,
        engineVersion: this.replayData.engineVersion,
        config: this.replayData.config
      },
      this.replayData.inputs,
      this.replayData.finalTick
    );

    // World
    this.scene.launch('world');
    this.worldScene = this.scene.get('world') as WorldScene;

    // HUD
    this.scene.launch('hud', {
      mode: 'replay',
      showFps: this.showFps,
      onPauseToggle: () => this.togglePause()
    });
    this.hudScene = this.scene.get('hud') as HudScene;
    this.scene.sendToBack('world');
    this.scene.bringToTop('hud');
    this.hudScene.setPaused(this.isPaused);
    this.worldScene?.setPaused(this.isPaused);
    this.worldScene?.setCollisionDebug(this.showCollisionDebug);
    this.input.keyboard?.addCapture('SPACE,A,D');
    this.input.keyboard?.on('keydown-SPACE', this.onPauseKey);
    window.addEventListener('keydown', this.onReplayHotkey, { capture: true });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.removeCapture('SPACE,A,D');
      this.input.keyboard?.off('keydown-SPACE', this.onPauseKey);
      window.removeEventListener('keydown', this.onReplayHotkey, { capture: true });
      if (this.scene.isActive('pause')) this.scene.stop('pause');
      if (this.scene.isActive('hud')) this.scene.stop('hud');
      if (this.scene.isActive('world')) this.scene.stop('world');
    });

    this.playMusic();
  }

  update(_time: number, delta: number) {
    const safeDelta = Math.min(delta, MAX_FRAME_DELTA_MS);

    if (this.isPaused) return;

    if (!this.session) return;
    if (this.session.isOver()) {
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
      if (this.session.isOver()) break;
      frame = this.session.step();
      for (const ev of frame.events) {
        this.handleEvent(ev);
      }
      this.tickAccumulator -= msPerTick;
      steps += 1;
    }

    if (frame) {
      this.renderFrame(frame, false);
      const tickCb = this.registry.get('__replayTickCb') as ((tick: number) => void) | null;
      tickCb?.(frame.tick);
    }

    if (steps === maxSteps && this.tickAccumulator >= msPerTick) {
      // Evita acumular atraso infinito se o frame time estiver ruim.
      this.tickAccumulator = 0;
    }

    if (this.session.isOver() && !this.endShown) {
      this.endShown = true;
      this.showReplayEnd();
    }
  }

  private renderFrame(frame: EngineFrame, handleEvents = true) {
    this.worldScene?.setFrame(frame);
    this.updateMusicForFrame(frame);

    if (handleEvents) {
      for (const ev of frame.events) {
        this.handleEvent(ev);
      }
    }

    // HUD
    const buffs: string[] = [];
    if (frame.player.shieldActive) buffs.push('escudo');
    if (frame.player.tripleShotActive) buffs.push('tiro 3×');
    if (frame.player.fiveShotActive) buffs.push('tiro 5×');
    if (frame.player.tripleScoreActive) buffs.push('score 3×');
    const status = `Buffs: ${buffs.length ? buffs.join(' · ') : '—'}`;
    const boss = frame.enemies.find((e) => e.kind === EnemyKind.Boss);
    const tickRate = this.replayData.config?.tickRate ?? TICK_RATE;
    this.hudScene?.updateHud({
      score: Math.floor(frame.score),
      lives: frame.player.lives,
      tick: frame.tick,
      tickRate,
      status,
      boss: boss ? { hp: boss.hp, maxHp: boss.maxHp } : null,
      ghostCount: frame.ghostKillCount ?? 0
    });

  }

  private showReplayEnd() {
    this.sound.get('bgm')?.stop();
    this.sound.get(AudioKey.BossBgm)?.stop();
    this.stopKamikazeCharge();
    if (this.scene.isActive('pause')) this.scene.stop('pause');
    if (this.scene.isActive('hud')) this.scene.stop('hud');
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const panelW = Math.min(uiPx(320), GAME_WIDTH - uiPx(60));
    const panelH = uiPx(240);
    const buttonW = uiPx(180);
    const buttonH = uiPx(52);
    const buttonY = cy + uiPx(78);

    this.endScreenObjects = [];

    const panel = this.add.rectangle(cx, cy, panelW, panelH, 0x07111f, 1).setDepth(50);
    this.endScreenObjects.push(panel);

    const title = this.add
      .text(cx, cy - uiPx(72), 'FIM DO REPLAY', {
        fontFamily: 'Aquire',
        fontSize: uiFont(22),
        color: '#8db34b',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(51);
    this.endScreenObjects.push(title);

    const name = this.replayData.playerName ?? 'Jogador';
    const nameText = this.add
      .text(cx, cy - uiPx(30), name, {
        fontFamily: 'Aquire',
        fontSize: uiFont(15),
        color: '#ddecc8',
        wordWrap: { width: panelW - uiPx(40) }
      })
      .setOrigin(0.5)
      .setDepth(51);
    this.endScreenObjects.push(nameText);

    const scoreText = this.add
      .text(cx, cy + uiPx(14), `Score: ${formatScore(this.replayData.score)}`, {
        fontFamily: 'Aquire',
        fontSize: uiFont(28),
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(51);
    this.endScreenObjects.push(scoreText);

    // Botão voltar
    const btnBg = this.add
      .rectangle(cx, buttonY, buttonW, buttonH, 0x3a6520, 1)
      .setDepth(51)
      .setInteractive({ useHandCursor: true });
    this.endScreenObjects.push(btnBg);

    const btnText = this.add
      .text(cx, buttonY, '← Voltar', {
        fontFamily: 'Aquire',
        fontSize: uiFont(16),
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(52);
    this.endScreenObjects.push(btnText);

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

  // ── Métodos públicos para controle externo (timeline overlay) ──

  /** Seek para um tick específico. Recria a sessão se for necessário retroceder. */
  seekToTick(targetTick: number) {
    if (!this.engineDef || !this.replayData || !this.engineDef.replaySupported) return;

    const clampedTick = Math.max(0, Math.min(targetTick, this.replayData.finalTick));

    // Se a tela de fim estava visível, limpa ela e reinicia sub-cenas
    if (this.endShown) {
      for (const obj of this.endScreenObjects) {
        if (obj.active) obj.destroy();
      }
      this.endScreenObjects = [];
      this.endShown = false;
      this.restartSubScenes();
    }

    const currentTick = this.session?.getTick() ?? 0;

    // Recria sessão se for retroceder ou sessão acabou
    if (clampedTick <= currentTick || !this.session || this.session.isOver()) {
      this.session = this.engineDef.createReplaySession(
        {
          runId: this.replayData.runId,
          seed: this.replayData.seed,
          engineVersion: this.replayData.engineVersion,
          config: this.replayData.config
        },
        this.replayData.inputs,
        this.replayData.finalTick
      );
    }

    this.tickAccumulator = 0;

    // Avança silenciosamente até o tick alvo
    let lastFrame: EngineFrame | null = null;
    while (!this.session.isOver() && this.session.getTick() < clampedTick) {
      lastFrame = this.session.step();
    }

    // Garante ao menos um frame renderizado
    if (!lastFrame && !this.session.isOver()) {
      lastFrame = this.session.step();
    }

    if (lastFrame) {
      this.renderFrame(lastFrame, false);
      const cb = this.registry.get('__replayTickCb') as ((tick: number) => void) | null;
      cb?.(lastFrame.tick);
    }
  }

  /** Pausa/retoma o replay sem abrir o menu de pausa. Usado pelos controles da timeline. */
  setReplayPaused(paused: boolean) {
    this.isPaused = paused;
    this.hudScene?.setPaused(paused);
    this.worldScene?.setPaused(paused);
    const bgm = this.sound.get('bgm');
    const bossBgm = this.sound.get(AudioKey.BossBgm);
    if (paused) {
      if (bgm?.isPlaying) bgm.pause();
      if (bossBgm?.isPlaying) bossBgm.pause();
      this.tickAccumulator = 0;
    } else {
      if (bossBgm?.isPaused) bossBgm.resume();
      else if (bgm?.isPaused) bgm.resume();
      if (this.scene.isActive('pause')) this.scene.stop('pause');
    }
  }

  getIsPaused(): boolean {
    return this.isPaused;
  }

  getCurrentTick(): number {
    return this.session?.getTick() ?? 0;
  }

  private skipSeconds(seconds: number) {
    const tickRate = this.replayData.config?.tickRate ?? TICK_RATE;
    const current = this.getCurrentTick();
    const target = current + Math.round(seconds * tickRate);
    this.seekToTick(Math.max(0, Math.min(target, this.replayData.finalTick)));
  }

  private restartSubScenes() {
    if (!this.scene.isActive('world')) {
      this.scene.launch('world');
      this.worldScene = this.scene.get('world') as WorldScene;
      this.scene.sendToBack('world');
    }
    if (!this.scene.isActive('hud')) {
      this.scene.launch('hud', {
        mode: 'replay',
        showFps: this.showFps,
        onPauseToggle: () => this.togglePause()
      });
      this.hudScene = this.scene.get('hud') as HudScene;
      this.scene.bringToTop('hud');
      this.hudScene.setPaused(this.isPaused);
    }
    this.worldScene?.setPaused(this.isPaused);
    this.worldScene?.setCollisionDebug(this.showCollisionDebug);
  }

  // Pause

  private togglePause() {
    this.isPaused = !this.isPaused;
    this.hudScene?.setPaused(this.isPaused);
    if (this.isPaused) this.tickAccumulator = 0;
    this.worldScene?.setPaused(this.isPaused);

    const bgm = this.sound.get('bgm');
    const bossBgm = this.sound.get(AudioKey.BossBgm);
    if (this.isPaused) {
      if (bgm?.isPlaying) bgm.pause();
      if (bossBgm?.isPlaying) bossBgm.pause();
      this.scene.launch('pause', {
        getFlags: () => ({
          showCollisionDebug: this.showCollisionDebug,
          showFps: this.showFps,
          musicVolume: this.musicVolume,
          sfxVolume: this.sfxVolume,
          debugInvincible: false,
          debugRunInvalid: false,
          debugScore: 0
        }),
        onTogglePause: () => this.togglePause(),
        onToggleCollision: () => {
          this.showCollisionDebug = !this.showCollisionDebug;
          this.registry.set('__showCollisionDebug', this.showCollisionDebug);
          writePersistedBool(LS_DEBUG_KEY, this.showCollisionDebug);
          this.worldScene?.setCollisionDebug(this.showCollisionDebug);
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
      if (bossBgm?.isPaused) bossBgm.resume();
      else if (bgm?.isPaused) bgm.resume();
      if (this.scene.isActive('pause')) {
        this.scene.stop('pause');
      }
    }
  }

  private getPauseScene(): PauseScene | null {
    const scene = this.scene.get('pause') as PauseScene | undefined;
    return scene ?? null;
  }

  private playKamikazeCharge() {
    this.stopKamikazeCharge();
    const tickRate = this.replayData.config?.tickRate ?? TICK_RATE;
    const durationMs = ((KAMIKAZE_AIM_TICKS + KAMIKAZE_LOCK_TICKS) / tickRate) * 1000;
    const sound =
      this.sound.add('kamikazeSiren', { loop: false, volume: 0 }) as
        | Phaser.Sound.WebAudioSound
        | Phaser.Sound.HTML5AudioSound
        | Phaser.Sound.NoAudioSound;
    sound.play();
    this.kamikazeChargeSound = sound;
    this.kamikazeChargeTween = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: durationMs,
      ease: 'Linear',
      onUpdate: (tween) => {
        sound.volume = (tween.getValue() ?? 0) * 0.65 * this.sfxVolume;
      }
    });
  }

  private stopKamikazeCharge() {
    if (!this.kamikazeChargeSound) return;
    if (this.kamikazeChargeTween) {
      this.kamikazeChargeTween.stop();
      this.kamikazeChargeTween = undefined;
    }
    this.kamikazeChargeSound.stop();
    this.kamikazeChargeSound.destroy();
    this.kamikazeChargeSound = undefined;
  }

  private handleEvent(ev: EngineEvent) {
    switch (ev.kind) {
      case EngineEventKind.Shot:
        if (ev.source === 'enemy') {
          const key = ev.fast ? AudioKey.EnemyShootFast : AudioKey.EnemyShoot;
          const base = ev.fast ? 0.22 : 0.16;
          this.sound.play(key, { volume: base * this.sfxVolume });
        } else {
          this.sound.play(AudioKey.Shoot, { volume: 0.12 * this.sfxVolume });
        }
        break;

      case EngineEventKind.PlayerHit:
        this.sound.play(AudioKey.Hit, { volume: 0.22 * this.sfxVolume });
        this.cameras.main.shake(90, 0.007);
        break;

      case EngineEventKind.EnemyHit:
        if (ev.enemyKind === EnemyKind.Asteroid) {
          this.sound.play(AudioKey.MeteorHit, { volume: 0.2 * this.sfxVolume });
        }
        break;

      case EngineEventKind.EnemyDestroyed: {
        if (ev.enemyKind === EnemyKind.Asteroid) {
          this.sound.play(AudioKey.MeteorExplode, { volume: 0.3 * this.sfxVolume });
        } else if (ev.enemyKind === EnemyKind.Kamikaze) {
          this.sound.play(AudioKey.KamikazeExplode, { volume: 0.28 * this.sfxVolume });
        } else {
          const base = ev.enemyKind === EnemyKind.Boss ? 0.38 : 0.22;
          this.sound.play(AudioKey.Explosion, { volume: base * this.sfxVolume });
        }
        this.worldScene?.spawnEnemyExplosion(ev.enemyKind, ev.x, ev.y);
        if (ev.points > 0) {
          this.worldScene?.spawnEnemyScorePopup(ev.points, ev.x, ev.y);
        }
        break;
      }

      case EngineEventKind.PowerupCollected:
        this.sound.play(AudioKey.Pickup, { volume: 0.2 * this.sfxVolume });
        break;

      case EngineEventKind.BossSpawned:
        this.sound.play(AudioKey.BossIntro, { volume: 0.24 * this.sfxVolume });
        break;

      case EngineEventKind.KamikazeWarning:
        this.playKamikazeCharge();
        break;

      case EngineEventKind.KamikazeSpawned:
        this.stopKamikazeCharge();
        this.sound.play(AudioKey.KamikazeFlyby, {
          volume: 0.5 * this.sfxVolume,
          rate: 1.12
        });
        break;

      case EngineEventKind.RailgunCharge:
        this.sound.play(AudioKey.RailgunCharge, {
          volume: 0.5 * this.sfxVolume
        });
        break;

      case EngineEventKind.RailgunFire:
        this.sound.play(AudioKey.RailgunFire, {
          volume: 0.75 * this.sfxVolume
        });
        break;

      case EngineEventKind.DestroyerPreparing:
        this.hudScene?.animateGhostsToCenter(ev.x, ev.y);
        break;

      case EngineEventKind.GhostAccumulated:
        this.hudScene?.animateGhostCollected(ev.x, ev.y, ev.count - 1);
        break;

      case EngineEventKind.DestroyerSummoned:
        this.sound.play(AudioKey.DestroyerSummon, { volume: 0.36 * this.sfxVolume });
        this.cameras.main.shake(150, 0.012);
        break;
    }
  }

  private playMusic() {
    this.stopBossMusic();
    if (!this.sound.get('bgm')) {
      this.sound.add('bgm', { loop: true, volume: this.musicVolume });
    }
    const bgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >('bgm');
    if (bgm) bgm.volume = this.musicVolume;
    if (bgm && !bgm.isPlaying) bgm.play();
  }

  private updateMusicForFrame(frame: EngineFrame) {
    const bgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >(AudioKey.Bgm);
    const bossBgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >(AudioKey.BossBgm);

    if (frame.blackHole?.active) {
      const nextVolume = this.musicVolume * (1 - Math.min(1, Math.max(0, frame.blackHole.progress)));
      if (bgm) {
        bgm.volume = nextVolume;
        if (!bgm.isPlaying) bgm.play();
      }
      if (bossBgm?.isPlaying) bossBgm.volume = 0;
      return;
    }

    if (frame.blackHole?.complete || frame.backgroundTheme === 'boss') {
      if (bgm?.isPlaying) bgm.stop();
      if (!bossBgm) {
        this.sound.add(AudioKey.BossBgm, { loop: true, volume: this.musicVolume });
      }
      const currentBossBgm = this.sound.get<
        Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
      >(AudioKey.BossBgm);
      if (currentBossBgm) {
        currentBossBgm.volume = this.musicVolume;
        if (!currentBossBgm.isPlaying) currentBossBgm.play();
      }
      return;
    }

    if (bgm) bgm.volume = this.musicVolume;
    if (bossBgm?.isPlaying) bossBgm.stop();
  }

  private stopBossMusic() {
    const bossBgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >(AudioKey.BossBgm);
    if (bossBgm?.isPlaying) bossBgm.stop();
  }

  private setMusicVolume(value: number) {
    this.musicVolume = clamp01(value);
    const bgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >('bgm');
    if (bgm) bgm.volume = this.musicVolume;
    const bossBgm = this.sound.get<
      Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound | Phaser.Sound.NoAudioSound
    >(AudioKey.BossBgm);
    if (bossBgm) bossBgm.volume = this.musicVolume;
    writePersistedNumber(LS_MUSIC_VOL_KEY, this.musicVolume);
  }

  private setSfxVolume(value: number) {
    this.sfxVolume = clamp01(value);
    writePersistedNumber(LS_SFX_VOL_KEY, this.sfxVolume);
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    );
  }
}
