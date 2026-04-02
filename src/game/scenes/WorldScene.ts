import Phaser from 'phaser';
import { STARFIELD_SPEED, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { EnemyKind } from '$lib/engine/types';
import type { EngineFrame } from '$lib/engine/types';
import {
  ASTEROID_R,
  BOSS_R,
  EBULLET_R,
  PLAYER_R,
  FIGHTER_R,
  POWERUP_R
} from '$lib/engine/constants';
import { TextureKey } from '../enums';
import { BulletRenderer } from '../entities/BulletRenderer';
import { PowerUpRenderer } from '../entities/PowerUpRenderer';
import { PlayerRenderer } from '../entities/PlayerRenderer';
import { FighterRenderer } from '../entities/enemies/FighterRenderer';
import { AsteroidRenderer } from '../entities/enemies/AsteroidRenderer';
import { BossRenderer } from '../entities/enemies/BossRenderer';
import { uiFont, uiPx } from '../ui';

const MAX_FRAME_DELTA_MS = 250;

export class WorldScene extends Phaser.Scene {
  private stars?: Phaser.GameObjects.TileSprite;
  private paused = false;
  private ready = false;
  private pendingFrame?: EngineFrame;
  private pendingCollision: boolean | null = null;

  private showCollisionDebug = false;
  private debugGraphics?: Phaser.GameObjects.Graphics;
  private lastFrame?: EngineFrame;

  private playerRenderer!: PlayerRenderer;
  private fighterRenderer!: FighterRenderer;
  private asteroidRenderer!: AsteroidRenderer;
  private bossRenderer!: BossRenderer;
  private playerBulletRenderer!: BulletRenderer;
  private enemyBulletRenderer!: BulletRenderer;
  private enemyFastBulletRenderer!: BulletRenderer;
  private powerUpRenderer!: PowerUpRenderer;
  private enemyBulletsFast: EngineFrame['enemyBullets'] = [];
  private enemyBulletsNormal: EngineFrame['enemyBullets'] = [];

  constructor() {
    super('world');
  }

  create() {
    this.stars = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, TextureKey.Starfield)
      .setDepth(0);

    this.playerRenderer = new PlayerRenderer(this);
    this.fighterRenderer = new FighterRenderer();
    this.asteroidRenderer = new AsteroidRenderer();
    this.bossRenderer = new BossRenderer();

    this.playerBulletRenderer = new BulletRenderer({ texture: TextureKey.PlayerBullet });
    this.enemyBulletRenderer = new BulletRenderer({
      texture: TextureKey.EnemyBullet,
      rotateToMovement: true
    });
    this.enemyFastBulletRenderer = new BulletRenderer({
      texture: TextureKey.EnemyBulletFast,
      rotateToMovement: true,
      scale: 0.55
    });
    this.powerUpRenderer = new PowerUpRenderer();

    this.debugGraphics = this.add.graphics().setDepth(25).setVisible(this.showCollisionDebug);

    this.ready = true;

    if (this.pendingCollision !== null) {
      this.setCollisionDebug(this.pendingCollision);
      this.pendingCollision = null;
    }
    if (this.pendingFrame) {
      this.setFrame(this.pendingFrame);
      this.pendingFrame = undefined;
    }
  }

  update(_time: number, delta: number) {
    if (!this.stars) return;
    if (this.paused) return;
    const safeDelta = Math.min(delta, MAX_FRAME_DELTA_MS);
    this.stars.tilePositionY -= (safeDelta / 1000) * STARFIELD_SPEED;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
  }

  public setCollisionDebug(show: boolean) {
    if (!this.ready) {
      this.pendingCollision = show;
      return;
    }
    this.showCollisionDebug = show;
    if (!this.debugGraphics) return;
    this.debugGraphics.setVisible(show);
    if (!show) {
      this.debugGraphics.clear();
      return;
    }
    if (this.lastFrame) {
      this.renderCollisionDebug(this.lastFrame);
    }
  }

  public setFrame(frame: EngineFrame) {
    if (!this.ready) {
      this.pendingFrame = frame;
      return;
    }
    this.lastFrame = frame;
    this.playerRenderer.update(frame.player, frame.tick);
    this.fighterRenderer.sync(this, frame.enemies, frame.tick);
    this.asteroidRenderer.sync(this, frame.enemies, frame.tick);
    this.bossRenderer.syncWithAim(this, frame.enemies, frame.tick, frame.player.x, frame.player.y);
    this.playerBulletRenderer.sync(this, frame.playerBullets);
    this.enemyBulletsFast.length = 0;
    this.enemyBulletsNormal.length = 0;
    for (const b of frame.enemyBullets) {
      if (b.fast) {
        this.enemyBulletsFast.push(b);
      } else {
        this.enemyBulletsNormal.push(b);
      }
    }
    this.enemyBulletRenderer.sync(this, this.enemyBulletsNormal);
    this.enemyFastBulletRenderer.sync(this, this.enemyBulletsFast);
    this.powerUpRenderer.sync(this, frame.powerUps);

    if (this.showCollisionDebug) {
      this.renderCollisionDebug(frame);
    } else {
      this.debugGraphics?.clear();
    }
  }

  public spawnEnemyExplosion(kind: EnemyKind, x: number, y: number) {
    const r = kind === EnemyKind.Boss ? 32 : 16;
    const circle = this.add.circle(x, y, r, 0xff83cf, 1).setDepth(20);
    this.tweens.add({
      targets: circle,
      scaleX: 2.5,
      scaleY: 2.5,
      duration: 220,
      ease: 'Power2',
      onComplete: () => circle.destroy()
    });
  }

  public spawnEnemyScorePopup(points: number, x: number, y: number) {
    const label = this.add
      .text(x, y - uiPx(6), `+${Math.round(points)}`, {
        fontFamily: 'Aquire',
        fontSize: uiFont(18),
        color: '#b8de6b',
        stroke: '#07110c',
        strokeThickness: 3,
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(21);
    label.setColor('#b8de6b').setStroke('#07110c', 3);

    this.tweens.add({
      targets: label,
      y: y - uiPx(32),
      alpha: 0,
      duration: 650,
      ease: 'Power1',
      onComplete: () => label.destroy()
    });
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

    draw(frame.player.x, frame.player.y, PLAYER_R, 0x33ff77);

    for (const b of frame.playerBullets) {
      draw(b.x, b.y, EBULLET_R, 0x8ed0ff, 0.6);
    }
    for (const b of frame.enemyBullets) {
      draw(b.x, b.y, EBULLET_R, 0xff7a7a, 0.6);
    }
    for (const p of frame.powerUps) {
      draw(p.x, p.y, POWERUP_R, 0xffe28a, 0.6);
    }
    for (const e of frame.enemies) {
      draw(e.x, e.y, enemyR(e.kind), 0xff9af2, 0.7);
    }
  }
}
