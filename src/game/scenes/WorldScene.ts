import Phaser from 'phaser';
import { STARFIELD_SPEED, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { EnemyKind } from '$lib/engine/types';
import type { EngineFrame } from '$lib/engine/types';
import {
  ASTEROID_R,
  BOSS_R,
  EBULLET_R,
  KAMIKAZE_R,
  KAMIKAZE_WARNING_MARGIN,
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
import { KamikazeRenderer } from '../entities/enemies/KamikazeRenderer';
import { GhostRenderer } from '../entities/enemies/GhostRenderer';
import { GoldenAsteroidRenderer } from '../entities/enemies/GoldenAsteroidRenderer';
import { DestroyerRenderer } from '../entities/enemies/DestroyerRenderer';
import { uiFont, uiPx } from '../ui';

const MAX_FRAME_DELTA_MS = 250;

export class WorldScene extends Phaser.Scene {
  private stars: Phaser.GameObjects.Image[] = [];
  private blackHoleGraphics?: Phaser.GameObjects.Graphics;
  private currentBackgroundTheme: 'normal' | 'boss' = 'normal';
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
  private goldenAsteroidRenderer!: GoldenAsteroidRenderer;
  private bossRenderer!: BossRenderer;
  private kamikazeRenderer!: KamikazeRenderer;
  private ghostRenderer!: GhostRenderer;
  private destroyerRenderer!: DestroyerRenderer;
  private playerBulletRenderer!: BulletRenderer;
  private enemyBulletRenderer!: BulletRenderer;
  private enemyFastBulletRenderer!: BulletRenderer;
  private powerUpRenderer!: PowerUpRenderer;
  private enemyBulletsFast: EngineFrame['enemyBullets'] = [];
  private enemyBulletsNormal: EngineFrame['enemyBullets'] = [];
  private kamikazeWarning?: Phaser.GameObjects.Image;
  private railgunGraphics?: Phaser.GameObjects.Graphics;

  constructor() {
    super('world');
  }

  create() {
    this.stars = this.createScrollingBackground(TextureKey.Starfield);
    this.currentBackgroundTheme = 'normal';
    this.blackHoleGraphics = this.add.graphics().setDepth(29);

    this.playerRenderer = new PlayerRenderer(this);
    this.fighterRenderer = new FighterRenderer();
    this.asteroidRenderer = new AsteroidRenderer();
    this.goldenAsteroidRenderer = new GoldenAsteroidRenderer();
    this.bossRenderer = new BossRenderer();
    this.kamikazeRenderer = new KamikazeRenderer();
    this.ghostRenderer = new GhostRenderer();
    this.destroyerRenderer = new DestroyerRenderer();

    this.playerBulletRenderer = new BulletRenderer({
      texture: TextureKey.PlayerBullet,
      rotateToMovement: true
    });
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
    this.railgunGraphics = this.add.graphics().setDepth(12);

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
    if (this.stars.length === 0) return;
    if (this.paused) return;
    const safeDelta = Math.min(delta, MAX_FRAME_DELTA_MS);
    this.scrollBackground((safeDelta / 1000) * STARFIELD_SPEED);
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
    this.goldenAsteroidRenderer.sync(this, frame.enemies, frame.tick);
    this.bossRenderer.syncWithAim(this, frame.enemies, frame.tick, frame.player.x, frame.player.y);
    this.kamikazeRenderer.sync(this, frame.enemies, frame.tick);
    this.playerBulletRenderer.sync(this, frame.playerBullets);
    this.ghostRenderer.sync(this, frame.enemies, frame.tick);
    this.destroyerRenderer.sync(this, frame.enemies, frame.tick);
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
    this.renderRailguns(frame);
    this.renderKamikazeWarning(frame);
    this.renderBlackHole(frame);

    if (this.showCollisionDebug) {
      this.renderCollisionDebug(frame);
    } else {
      this.debugGraphics?.clear();
    }
  }

  public spawnEnemyExplosion(kind: EnemyKind, x: number, y: number) {
    if (kind === EnemyKind.Kamikaze) {
      const burst = this.add.image(x, y, TextureKey.KamikazeExplosion).setDepth(20);
      burst.setScale(0.7);
      this.tweens.add({
        targets: burst,
        scaleX: 2.2,
        scaleY: 2.2,
        alpha: 0,
        duration: 260,
        ease: 'Power2',
        onComplete: () => burst.destroy()
      });
      return;
    }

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

  private renderBlackHole(frame: EngineFrame) {
    const theme = frame.backgroundTheme ?? 'normal';
    if (theme !== this.currentBackgroundTheme) {
      this.currentBackgroundTheme = theme;
      const texture = theme === 'boss' ? TextureKey.SkyPatternBoss : TextureKey.Starfield;
      for (const star of this.stars) {
        star.setTexture(texture);
      }
    }

    if (!this.blackHoleGraphics) {
      this.blackHoleGraphics = this.add.graphics().setDepth(29);
    }

    const g = this.blackHoleGraphics;
    g.clear();

    const blackHole = frame.blackHole;
    if (!blackHole) return;

    const maxRadius = Math.hypot(GAME_WIDTH, GAME_HEIGHT) / 2;
    const radius = Math.max(0, maxRadius * blackHole.progress);

    g.fillStyle(0x000000, 1);
    g.fillCircle(GAME_WIDTH / 2, GAME_HEIGHT / 2, radius);
  }

  private createScrollingBackground(texture: string): Phaser.GameObjects.Image[] {
    return [0, -GAME_HEIGHT].map((y) =>
      this.add
        .image(0, y, texture)
        .setOrigin(0, 0)
        .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
        .setDepth(0)
    );
  }

  private scrollBackground(deltaY: number) {
    for (const star of this.stars) {
      star.y += deltaY;
      if (star.y >= GAME_HEIGHT) {
        star.y -= GAME_HEIGHT * 2;
      }
    }
  }

  private renderKamikazeWarning(frame: EngineFrame) {
    const warning = frame.kamikazeWarning;
    if (!warning) {
      if (this.kamikazeWarning) this.kamikazeWarning.setVisible(false);
      return;
    }

    if (!this.kamikazeWarning) {
      this.kamikazeWarning = this.add
        .image(0, 0, TextureKey.KamikazeWarning)
        .setDepth(19);
    }

    const margin = KAMIKAZE_WARNING_MARGIN;
    let x = GAME_WIDTH / 2;
    let y = GAME_HEIGHT / 2;
    let rotation = 0;

    if (warning.edge === 'left') {
      x = margin;
      y = Phaser.Math.Clamp(warning.coord, margin, GAME_HEIGHT - margin);
      rotation = 0;
    } else if (warning.edge === 'right') {
      x = GAME_WIDTH - margin;
      y = Phaser.Math.Clamp(warning.coord, margin, GAME_HEIGHT - margin);
      rotation = Math.PI;
    } else if (warning.edge === 'top') {
      x = Phaser.Math.Clamp(warning.coord, margin, GAME_WIDTH - margin);
      y = margin;
      rotation = Math.PI / 2;
    } else {
      x = Phaser.Math.Clamp(warning.coord, margin, GAME_WIDTH - margin);
      y = GAME_HEIGHT - margin;
      rotation = -Math.PI / 2;
    }

    const pulse = warning.locked ? 1 : 0.55 + 0.45 * Math.sin(frame.tick / 4);
    const alpha = warning.locked ? 1 : 0.4 + 0.5 * pulse;
    this.kamikazeWarning
      .setPosition(x, y)
      .setRotation(rotation)
      .setVisible(true)
      .setAlpha(alpha);
  }

  private renderRailguns(frame: EngineFrame) {
    if (!this.railgunGraphics) return;
    const g = this.railgunGraphics;
    g.clear();

    const pulse = 0.6 + 0.4 * Math.sin(frame.tick / 6);
    for (const beam of frame.railguns) {
      const isFire = beam.phase === 'fire';
      if (isFire) {
        g.lineStyle(12, 0x3dff6a, 0.18);
        g.beginPath();
        g.moveTo(beam.x1, beam.y1);
        g.lineTo(beam.x2, beam.y2);
        g.strokePath();

        g.lineStyle(6, 0x6dff8b, 0.85);
        g.beginPath();
        g.moveTo(beam.x1, beam.y1);
        g.lineTo(beam.x2, beam.y2);
        g.strokePath();
      } else {
        g.lineStyle(4, 0x4cff6b, 0.25 * pulse);
        g.beginPath();
        g.moveTo(beam.x1, beam.y1);
        g.lineTo(beam.x2, beam.y2);
        g.strokePath();

        g.lineStyle(2, 0x9bffb1, 0.35 * pulse);
        g.beginPath();
        g.moveTo(beam.x1, beam.y1);
        g.lineTo(beam.x2, beam.y2);
        g.strokePath();
      }
    }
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

  public spawnEnemyDamagePopup(damage: number, x: number, y: number) {
    const label = this.add
      .text(x, y - uiPx(18), `-${Math.max(1, Math.round(damage))}`, {
        fontFamily: 'Aquire',
        fontSize: uiFont(16),
        color: '#ff8b8b',
        stroke: '#250808',
        strokeThickness: 3,
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.tweens.add({
      targets: label,
      y: y - uiPx(44),
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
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
      if (kind === EnemyKind.Kamikaze) return KAMIKAZE_R;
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
