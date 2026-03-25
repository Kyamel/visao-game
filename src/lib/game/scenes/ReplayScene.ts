// $lib/game/scenes/ReplayScene.ts
//
// Renderiza um replay determinístico usando a engine canônica.
// Phaser é apenas o renderer — toda a lógica vem da engine.
// Os frames são pré-simulados em create() e avançados a 60 ticks/s em update().

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, BOSS_SCORE_STEP } from '../config';
import { createReplaySession } from '$lib/engine/replay';
import { TICK_RATE } from '$lib/engine/constants';
import type { EngineFrame } from '$lib/engine/types';
import type { ReplayData } from '../types';

const MS_PER_TICK = 1000 / TICK_RATE;

type SpritePool = Map<number, Phaser.GameObjects.Image>;

function syncPool<T extends { id: number; x: number; y: number }>(
  scene: Phaser.Scene,
  pool: SpritePool,
  entities: T[],
  texture: string | ((e: T) => string),
  depth: number
): void {
  const active = new Set<number>();
  for (const e of entities) {
    active.add(e.id);
    let img = pool.get(e.id);
    if (!img) {
      const key = typeof texture === 'function' ? texture(e) : texture;
      img = scene.add.image(e.x, e.y, key).setDepth(depth);
      pool.set(e.id, img);
    }
    img.setPosition(e.x, e.y).setVisible(true);
  }
  for (const [id, img] of pool) {
    if (!active.has(id)) img.setVisible(false);
  }
}

export class ReplayScene extends Phaser.Scene {
  private frames: EngineFrame[] = [];
  private frameIdx = 0;
  private lastTickAt = 0;
  private endShown = false;

  private stars!: Phaser.GameObjects.TileSprite;
  private playerImg!: Phaser.GameObjects.Image;
  private shieldCircle!: Phaser.GameObjects.Arc;

  private enemyPool: SpritePool = new Map();
  private playerBulletPool: SpritePool = new Map();
  private enemyBulletPool: SpritePool = new Map();
  private powerUpPool: SpritePool = new Map();

  private hudScore!: Phaser.GameObjects.Text;
  private hudLives!: Phaser.GameObjects.Text;
  private hudBoss!: Phaser.GameObjects.Text;
  private bossBarFrame!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;

  private replayData!: ReplayData;

  constructor() {
    super('replay');
  }

  init(data: ReplayData) {
    this.replayData = data;
  }

  create() {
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

    this.playerImg = this.add
      .image(GAME_WIDTH / 2, GAME_HEIGHT - 120, 'player')
      .setDepth(10);

    // HUD background
    this.add
      .rectangle(GAME_WIDTH / 2, 44, GAME_WIDTH - 30, 58, 0x0b1426, 0.72)
      .setStrokeStyle(1, 0x8db34b, 0.3)
      .setDepth(20);

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial',
      fontSize: '18px',
      color: '#f0f7e4',
      fontStyle: 'bold'
    };

    this.hudScore = this.add.text(24, 24, 'Score: 0', textStyle).setDepth(21);
    this.hudLives = this.add
      .text(24, 48, 'Vidas: 3', { ...textStyle, fontSize: '14px' })
      .setDepth(21);
    this.hudBoss = this.add
      .text(GAME_WIDTH - 24, 24, `Boss em ${BOSS_SCORE_STEP}`, {
        ...textStyle,
        fontSize: '14px'
      })
      .setOrigin(1, 0)
      .setDepth(21);

    this.bossBarFrame = this.add
      .rectangle(GAME_WIDTH / 2, 82, GAME_WIDTH - 40, 10)
      .setStrokeStyle(1, 0xff8ed8, 0.55)
      .setDepth(21)
      .setVisible(false);

    this.bossBarFill = this.add
      .rectangle(20, 82, GAME_WIDTH - 40, 8, 0xff8ed8, 0.9)
      .setOrigin(0, 0.5)
      .setDepth(21)
      .setVisible(false);

    // Badge REPLAY
    this.add
      .rectangle(GAME_WIDTH - 8, 8, 80, 22, 0xcc2222, 0.85)
      .setOrigin(1, 0)
      .setDepth(30);
    this.add
      .text(GAME_WIDTH - 14, 11, '● REPLAY', {
        fontFamily: 'Arial',
        fontSize: '11px',
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(1, 0)
      .setDepth(31);

    this.lastTickAt = this.time.now;
  }

  update(time: number) {
    this.stars.tilePositionY -= 1.4;

    if (this.frameIdx >= this.frames.length) {
      if (!this.endShown) {
        this.endShown = true;
        this.showReplayEnd();
      }
      return;
    }

    if (time - this.lastTickAt < MS_PER_TICK) return;
    this.lastTickAt += MS_PER_TICK;

    this.renderFrame(this.frames[this.frameIdx++]);
  }

  private renderFrame(frame: EngineFrame) {
    // Player
    this.playerImg.setPosition(frame.player.x, frame.player.y).setVisible(true);

    const shieldOn = frame.player.shieldActive;
    this.shieldCircle.setPosition(frame.player.x, frame.player.y).setVisible(shieldOn);

    if (frame.player.invincible) {
      this.playerImg.setAlpha(this.frameIdx % 8 < 4 ? 0.4 : 1);
    } else {
      this.playerImg.setAlpha(1);
    }

    // Entities
    syncPool(this, this.enemyPool, frame.enemies, (e) => e.kind, 8);
    syncPool(this, this.playerBulletPool, frame.playerBullets, 'playerBullet', 7);
    syncPool(this, this.enemyBulletPool, frame.enemyBullets, 'enemyBullet', 7);
    syncPool(this, this.powerUpPool, frame.powerUps, (p) => {
      const map: Record<string, string> = {
        shield: 'powerupShield',
        double_fire: 'powerupDoubleFire',
        double_score: 'powerupDoubleScore'
      };
      return map[p.kind] ?? 'powerupShield';
    }, 8);

    // Explosion flash for destroyed enemies
    for (const ev of frame.events) {
      if (ev.kind === 'enemy_destroyed') {
        const r = ev.enemyKind === 'boss' ? 32 : 16;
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
    this.hudScore.setText(`Score: ${Math.floor(frame.score)}`);
    this.hudLives.setText(`Vidas: ${frame.player.lives}`);

    const boss = frame.enemies.find((e) => e.kind === 'boss');
    if (boss) {
      this.hudBoss.setText('Boss ativo!');
      this.bossBarFrame.setVisible(true);
      this.bossBarFill.setVisible(true);
      const maxW = GAME_WIDTH - 40;
      this.bossBarFill.width = maxW * Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
    } else {
      this.hudBoss.setText(`Boss em ${frame.nextBossScore}`);
      this.bossBarFrame.setVisible(false);
      this.bossBarFill.setVisible(false);
    }
  }

  private showReplayEnd() {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    this.add.rectangle(cx, cy, GAME_WIDTH, 200, 0x07111f, 0.92).setDepth(50);

    this.add
      .text(cx, cy - 56, 'FIM DO REPLAY', {
        fontFamily: 'Arial',
        fontSize: '22px',
        color: '#8db34b',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(51);

    const name = this.replayData.playerName ?? 'Jogador';
    this.add
      .text(cx, cy - 24, name, {
        fontFamily: 'Arial',
        fontSize: '15px',
        color: '#ddecc8'
      })
      .setOrigin(0.5)
      .setDepth(51);

    this.add
      .text(cx, cy + 8, `Score: ${this.replayData.score.toLocaleString('pt-BR')}`, {
        fontFamily: 'Arial',
        fontSize: '28px',
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(51);

    // Botão voltar
    const btnBg = this.add
      .rectangle(cx, cy + 60, 160, 44, 0x3a6520, 1)
      .setDepth(51)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(cx, cy + 60, '← Voltar', {
        fontFamily: 'Arial',
        fontSize: '16px',
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(52);

    btnBg.on('pointerup', () => {
      window.history.back();
    });

    btnBg.on('pointerover', () => btnBg.setFillStyle(0x4a7a2a));
    btnBg.on('pointerout', () => btnBg.setFillStyle(0x3a6520));
  }
}
