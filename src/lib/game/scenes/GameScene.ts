// $lib/game/scenes/GameScene.ts
import Phaser from 'phaser';
import {
  BASE_POINTS_PER_SECOND,
  BOSS_SCORE_STEP,
  GAME_HEIGHT,
  GAME_WIDTH
} from '../config';
import { Bullet } from '../entities/Bullet';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { DifficultySystem } from '../systems/DifficultySystem';
import type { PowerUpType } from '../types';
import { startRun } from '../services';

type StartFormData = {
  name: string;
  course: string;
  email?: string;
};

type RunMeta = {
  runId: string;
  playerId: string;
  emailPendingVerification: boolean;
};

type GameOverData = {
  score: number;
  duration: number;
  runId: string;
  playerId: string;
  playerName: string;
  course: string;
  email?: string;
  emailPendingVerification: boolean;
};

export class GameScene extends Phaser.Scene {
  private isWaitingForRun = true;
  private isGameOver = false;
  private gameOverPending = false;

  private score = 0;
  private elapsedSeconds = 0;
  private runStartedAt = 0;
  private lastPassiveScoreAt = 0;
  private lastSpawnAt = 0;
  private nextBossScore = BOSS_SCORE_STEP;
  private bossEnemy: Enemy | null = null;

  private player!: Player;
  private stars!: Phaser.GameObjects.TileSprite;
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private powerUps!: Phaser.Physics.Arcade.Group;

  private hudScore!: Phaser.GameObjects.Text;
  private hudLives!: Phaser.GameObjects.Text;
  private hudBoss!: Phaser.GameObjects.Text;
  private hudStatus!: Phaser.GameObjects.Text;
  private bossBarFrame!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;

  private difficulty = new DifficultySystem();
  private invincibilityTimer?: Phaser.Time.TimerEvent;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  private startData!: StartFormData;
  private runMeta: RunMeta | null = null;

  private loadingText?: Phaser.GameObjects.Text;
  private errorText?: Phaser.GameObjects.Text;
  private retryZone?: Phaser.GameObjects.Zone;
  private retryText?: Phaser.GameObjects.Text;
  private retryBg?: Phaser.GameObjects.Graphics;

  constructor() {
    super('game');
  }

  init(data: StartFormData) {
    this.startData = data;
  }

  create() {
    this.isWaitingForRun = true;
    this.isGameOver = false;
    this.gameOverPending = false;

    this.stars = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.92);

    this.player = new Player(this);
    this.player.resetRunState();

    this.cursors = this.input.keyboard!.createCursorKeys();

    this.playerBullets = this.physics.add.group({
      classType: Bullet,
      maxSize: 80,
      runChildUpdate: true,
      createCallback: (go) => {
        (go as Bullet).setTexture('playerBullet');
      }
    });

    this.enemyBullets = this.physics.add.group({
      classType: Bullet,
      maxSize: 80,
      runChildUpdate: true,
      createCallback: (go) => {
        (go as Bullet).setTexture('enemyBullet');
      }
    });

    this.enemies = this.physics.add.group({
      classType: Enemy,
      maxSize: 40,
      createCallback: (go) => {
        const enemy = go as Enemy;
        if (!enemy.texture?.key) enemy.setTexture('enemy');
      }
    });

    this.powerUps = this.physics.add.group({
      classType: PowerUp,
      maxSize: 16
    });

    this.createHud();
    this.createCollisions();

    this.physics.pause();
    this.showLoadingState('Iniciando run...');

    void this.beginRun();
  }

  private async beginRun() {
    try {
      this.runMeta = await startRun({
        name: this.startData.name,
        course: this.startData.course,
        email: this.startData.email
      });

      this.score = 0;
      this.elapsedSeconds = 0;
      this.lastSpawnAt = 0;
      this.nextBossScore = BOSS_SCORE_STEP;
      this.bossEnemy = null;
      this.runStartedAt = this.time.now;
      this.lastPassiveScoreAt = this.time.now;
      this.isWaitingForRun = false;
      this.isGameOver = false;
      this.gameOverPending = false;

      this.player.resetRunState();

      this.playerBullets.clear(false, false);
      this.enemyBullets.clear(false, false);
      this.enemies.clear(false, false);
      this.powerUps.clear(false, false);

      this.playerBullets.children.iterate((child) => {
        (child as Bullet | null)?.despawn();
        return true;
      });

      this.enemyBullets.children.iterate((child) => {
        (child as Bullet | null)?.despawn();
        return true;
      });

      this.enemies.children.iterate((child) => {
        const enemy = child as Enemy | null;
        if (enemy?.active) enemy.disableBody(true, true);
        return true;
      });

      this.powerUps.children.iterate((child) => {
        const pu = child as PowerUp | null;
        if (pu?.active) pu.despawn();
        return true;
      });

      this.hideTransientUi();
      this.physics.resume();
      this.playMusic();
      this.updateHud(this.time.now);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Falha inesperada ao iniciar a run.';
      this.showErrorState(message);
    }
  }

  private createHud() {
    const S: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial',
      fontSize: '18px',
      color: '#f0f7e4',
      fontStyle: 'bold'
    };

    this.add
      .rectangle(GAME_WIDTH / 2, 44, GAME_WIDTH - 30, 58, 0x0b1426, 0.72)
      .setStrokeStyle(1, 0x8db34b, 0.3);

    this.hudScore = this.add.text(24, 24, 'Score: 0', S);
    this.hudLives = this.add.text(24, 48, 'Vidas: 3', {
      ...S,
      fontSize: '14px'
    });

    this.hudBoss = this.add.text(GAME_WIDTH - 24, 24, `Boss em ${BOSS_SCORE_STEP}`, {
      ...S,
      fontSize: '14px'
    }).setOrigin(1, 0);

    this.hudStatus = this.add.text(GAME_WIDTH - 24, 46, 'Buffs: —', {
      fontFamily: 'Arial',
      fontSize: '12px',
      color: '#b5d0a0'
    }).setOrigin(1, 0);

    this.bossBarFrame = this.add
      .rectangle(GAME_WIDTH / 2, 82, GAME_WIDTH - 40, 10)
      .setStrokeStyle(1, 0xff8ed8, 0.55)
      .setVisible(false);

    this.bossBarFill = this.add
      .rectangle(20, 82, GAME_WIDTH - 40, 8, 0xff8ed8, 0.9)
      .setOrigin(0, 0.5)
      .setVisible(false);
  }

  private createCollisions() {
    this.physics.add.overlap(
      this.playerBullets,
      this.enemies,
      (bulletObj, enemyObj) => {
        const bullet = bulletObj as Bullet;
        const enemy = enemyObj as Enemy;

        if (!bullet.active || !enemy.active || this.isGameOver) return;

        bullet.despawn();
        const destroyed = enemy.receiveDamage(bullet.damage);
        if (destroyed) {
          this.handleEnemyDestroyed(enemy);
        }
      },
      undefined,
      this
    );

    this.physics.add.overlap(
      this.player,
      this.enemies,
      (_playerObj, enemyObj) => {
        const enemy = enemyObj as Enemy;
        if (!enemy.active || this.isGameOver) return;

        enemy.disableBody(true, true);
        this.damagePlayer(enemy.collisionDamage);
      },
      undefined,
      this
    );

    this.physics.add.overlap(
      this.player,
      this.enemyBullets,
      (_playerObj, bulletObj) => {
        const bullet = bulletObj as Bullet;
        if (!bullet.active || this.isGameOver) return;

        bullet.despawn();
        this.damagePlayer(bullet.damage);
      },
      undefined,
      this
    );

    this.physics.add.overlap(
      this.player,
      this.powerUps,
      (_playerObj, powerUpObj) => {
        const powerUp = powerUpObj as PowerUp;
        if (!powerUp.active || this.isGameOver) return;

        const type = powerUp.powerType;
        powerUp.despawn();
        this.collectPowerUp(type);
      },
      undefined,
      this
    );
  }

  private showLoadingState(message: string) {
    this.hideTransientUi();
    this.loadingText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message, {
        fontFamily: 'Arial',
        fontSize: '18px',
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
        fontSize: '15px',
        color: '#ff8a8a',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 80 }
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.retryBg = this.add.graphics().setDepth(50);
    this.retryBg.fillStyle(0x7aa23c, 1);
    this.retryBg.fillRoundedRect(GAME_WIDTH / 2 - 82, GAME_HEIGHT / 2 + 10, 164, 48, 999);

    this.retryText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 34, 'Tentar novamente', {
        fontFamily: 'Arial',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#07110c'
      })
      .setOrigin(0.5)
      .setDepth(51);

    this.retryZone = this.add
      .zone(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 34, 164, 48)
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

  update(time: number) {
    this.stars.tilePositionY -= 1.4;

    if (this.isWaitingForRun || this.isGameOver) return;

    if (this.gameOverPending) {
      this.gameOverPending = false;
      this.doGameOver();
      return;
    }

    this.elapsedSeconds = Math.max(1, Math.floor((time - this.runStartedAt) / 1000));

    this.player.update(this.cursors, time);

    this.handleAutoFire(time);
    this.handleSpawns(time);
    this.handleEnemyFire(time);
    this.handlePassiveScore(time);
    this.checkBossTrigger();
    this.cleanupOffscreen();
    this.updateHud(time);
  }

  private playMusic() {
    if (!this.sound.get('bgm')) {
      this.sound.add('bgm', { loop: true, volume: 0.22 });
    }

    const bgm = this.sound.get('bgm');
    if (bgm && !bgm.isPlaying) bgm.play();
  }

  private handleAutoFire(time: number) {
    if (!this.player.canShoot(time)) return;

    const bulletA = this.playerBullets.get() as Bullet | null;
    if (!bulletA) return;

    const doubleFire = this.player.isDoubleFireActive(time);

    bulletA.fire(this.player.x, this.player.y - 28, 0, -520, false, 1);

    if (doubleFire) {
      const bulletB = this.playerBullets.get() as Bullet | null;
      bulletA.setX(this.player.x - 12);
      if (bulletB) {
        bulletB.fire(this.player.x + 12, this.player.y - 28, 0, -520, false, 1);
      }
    }

    this.player.registerShot(time);
    this.sound.play('shoot', { volume: 0.12 });
  }

  private handleSpawns(time: number) {
    if (time < this.lastSpawnAt + this.difficulty.getSpawnIntervalMs(this.elapsedSeconds)) return;

    this.lastSpawnAt = time;

    const enemy = this.enemies.get() as Enemy | null;
    if (!enemy) return;

    const isAsteroid = this.difficulty.shouldSpawnAsteroid(this.elapsedSeconds);
    const texture = isAsteroid ? 'asteroid' : 'enemy';
    const kind = isAsteroid ? 'asteroid' : 'fighter';
    const hp = isAsteroid ? 2 : 1;
    const points = isAsteroid ? 120 : 80;
    const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
    const y = -40;
    const velocityY = this.difficulty.getEnemySpeed(this.elapsedSeconds);
    const velocityX = Phaser.Math.Between(-60, 60);

    enemy.spawn(x, y, texture, kind, hp, points, velocityX, velocityY);
    enemy.fireCooldownMs = this.difficulty.getEnemyFireCooldown(this.elapsedSeconds);
  }

  private handleEnemyFire(time: number) {
    this.enemies.children.iterate((child) => {
      const enemy = child as Enemy | null;
      if (!enemy?.active || !enemy.canShoot(time)) return true;
      if (enemy.kind === 'asteroid') return true;

      const bullet = this.enemyBullets.get() as Bullet | null;
      if (!bullet) return true;

      const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
      const speed = enemy.kind === 'boss' ? 290 : 240;

      bullet.fire(
        enemy.x,
        enemy.y + 24,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        true,
        enemy.kind === 'boss' ? 2 : 1
      );

      enemy.registerShot(time);
      this.sound.play('enemyShoot', { volume: 0.08 });

      return true;
    });
  }

  private handlePassiveScore(time: number) {
    const dt = (time - this.lastPassiveScoreAt) / 1000;
    if (dt <= 0) return;

    this.lastPassiveScoreAt = time;

    const perSec = this.difficulty.getPassiveScorePerSecond(this.elapsedSeconds);
    const mult = this.player.isDoubleScoreActive(time) ? 2 : 1;

    this.score += dt * Math.max(BASE_POINTS_PER_SECOND, perSec) * mult;
  }

  private handleEnemyDestroyed(enemy: Enemy) {
    const mult = this.player.isDoubleScoreActive(this.time.now) ? 2 : 1;
    const bonus = enemy.kind === 'asteroid' ? 20 : enemy.kind === 'boss' ? 700 : 0;

    this.score += (enemy.points + bonus) * mult;
    this.sound.play('explosion', { volume: enemy.kind === 'boss' ? 0.38 : 0.22 });

    const r = enemy.kind === 'boss' ? 32 : 16;
    const circle = this.add.circle(enemy.x, enemy.y, r, 0xff83cf, 0.8).setDepth(20);

    this.tweens.add({
      targets: circle,
      alpha: 0,
      scaleX: 2.5,
      scaleY: 2.5,
      duration: 220,
      ease: 'Power2',
      onComplete: () => circle.destroy()
    });

    if (enemy.kind === 'boss') {
      this.bossEnemy = null;
      this.bossBarFrame.setVisible(false);
      this.bossBarFill.setVisible(false);
      this.nextBossScore += BOSS_SCORE_STEP;
    } else {
      this.trySpawnPowerUp(enemy);
    }
  }

  private trySpawnPowerUp(enemy: Enemy) {
    if (Math.random() > (enemy.kind === 'asteroid' ? 0.2 : 0.1)) return;

    const pu = this.powerUps.get() as PowerUp | null;
    if (!pu) return;

    const roll = Math.random();
    const type: PowerUpType =
      roll < 0.33 ? 'shield' : roll < 0.66 ? 'double_fire' : 'double_score';

    pu.spawn(enemy.x, enemy.y, type, 130);
  }

  private collectPowerUp(type: PowerUpType) {
    const now = this.time.now;

    if (type === 'shield') {
      this.player.shieldUntil = now + 6000;
    } else if (type === 'double_fire') {
      this.player.doubleFireUntil = now + 6000;
    } else {
      this.player.doubleScoreUntil = now + 6000;
    }

    this.sound.play('pickup', { volume: 0.2 });
  }

  private damagePlayer(amount: number) {
    const now = this.time.now;

    if (this.isGameOver || this.gameOverPending) return;
    if (this.player.isShieldActive(now) || this.player.isInvincible(now)) return;

    this.player.invincibleUntil = now + 1600;
    this.player.lives -= amount;

    this.sound.play('hit', { volume: 0.22 });
    this.cameras.main.shake(90, 0.007);

    if (this.player.lives <= 0) {
      this.gameOverPending = true;
    } else {
      this.startInvincibilityFlash(1600);
    }
  }

  private startInvincibilityFlash(durationMs: number) {
    this.invincibilityTimer?.destroy();

    let tinted = false;
    this.invincibilityTimer = this.time.addEvent({
      delay: 120,
      repeat: Math.floor(durationMs / 120),
      callback: () => {
        if (!this.player?.active) return;

        tinted = !tinted;
        if (tinted) this.player.setTint(0xff4444);
        else this.player.clearTint();
      }
    });

    this.time.delayedCall(durationMs + 50, () => {
      if (this.player?.active) {
        this.player.clearTint();
        this.player.setAlpha(1);
      }
    });
  }

  private doGameOver() {
    if (!this.runMeta) {
      this.scene.start('start');
      return;
    }

    this.isGameOver = true;
    this.invincibilityTimer?.destroy();
    this.physics.pause();
    this.sound.get('bgm')?.stop();

    const data: GameOverData = {
      score: Math.floor(this.score),
      duration: Math.max(1, Math.floor(this.elapsedSeconds)),
      runId: this.runMeta.runId,
      playerId: this.runMeta.playerId,
      playerName: this.startData.name,
      course: this.startData.course,
      email: this.startData.email,
      emailPendingVerification: this.runMeta.emailPendingVerification
    };

    this.scene.start('gameover', data);
  }

  private updateHud(time: number) {
    this.hudScore.setText(`Score: ${Math.floor(this.score)}`);
    this.hudLives.setText(`Vidas: ${this.player.lives}`);

    if (this.bossEnemy?.active) {
      this.hudBoss.setText('Boss ativo!');
      this.bossBarFrame.setVisible(true);
      this.bossBarFill.setVisible(true);

      const maxW = GAME_WIDTH - 40;
      const maxHp = 18 + Math.floor(this.nextBossScore / 450);

      this.bossBarFill.width = maxW * Phaser.Math.Clamp(this.bossEnemy.hp / maxHp, 0, 1);
    } else {
      this.hudBoss.setText(`Boss em ${this.nextBossScore}`);
    }

    const buffs: string[] = [];
    if (this.player.isShieldActive(time)) buffs.push('escudo');
    if (this.player.isDoubleFireActive(time)) buffs.push('tiro 2×');
    if (this.player.isDoubleScoreActive(time)) buffs.push('score 2×');

    this.hudStatus.setText(`Buffs: ${buffs.length ? buffs.join(' · ') : '—'}`);
  }

  private checkBossTrigger() {
    if (this.bossEnemy?.active || this.score < this.nextBossScore) return;

    const boss = this.enemies.get() as Enemy | null;
    if (!boss) return;

    const hp = 18 + Math.floor(this.nextBossScore / 450);
    boss.spawn(GAME_WIDTH * 0.5, 120, 'boss', 'boss', hp, 900, 0, 30);
    boss.fireCooldownMs = Math.max(450, 900 - Math.floor(this.elapsedSeconds * 6));
    this.bossEnemy = boss;

    this.sound.play('boss', { volume: 0.24 });
  }

  private cleanupOffscreen() {
    this.powerUps.children.iterate((child) => {
      const pu = child as PowerUp | null;
      if (pu?.active && pu.y > GAME_HEIGHT + 60) pu.despawn();
      return true;
    });

    this.enemies.children.iterate((child) => {
      const enemy = child as Enemy | null;
      if (!enemy?.active) return true;

      if (
        enemy.y > GAME_HEIGHT + 80 ||
        enemy.x < -80 ||
        enemy.x > GAME_WIDTH + 80
      ) {
        enemy.disableBody(true, true);
      }
      return true;
    });

    return true;
  }
}