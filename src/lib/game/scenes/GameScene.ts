import Phaser from 'phaser';
import { BASE_POINTS_PER_SECOND, BOSS_SCORE_STEP, GAME_HEIGHT, GAME_WIDTH, PLAYER_MAX_LIVES } from '../config';
import { Bullet } from '../entities/Bullet';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { DifficultySystem } from '../systems/DifficultySystem';
import type { PowerUpType } from '../types';

export class GameScene extends Phaser.Scene {
  // ── State ────────────────────────────────────────
  private isWaiting = true;   // before begin() is called
  private isGameOver = false;
  private gameOverPending = false; // defers game-over out of physics callback

  // ── Game vars ─────────────────────────────────────
  private score = 0;
  private elapsedSeconds = 0;
  private runStartedAt = 0;
  private lastPassiveScoreAt = 0;
  private lastSpawnAt = 0;
  private nextBossScore = BOSS_SCORE_STEP;
  private bossEnemy: Enemy | null = null;

  // ── Entities ──────────────────────────────────────
  private player!: Player;
  private stars!: Phaser.GameObjects.TileSprite;
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private powerUps!: Phaser.Physics.Arcade.Group;

  // ── HUD ───────────────────────────────────────────
  private hudScore!: Phaser.GameObjects.Text;
  private hudLives!: Phaser.GameObjects.Text;
  private hudBoss!: Phaser.GameObjects.Text;
  private hudStatus!: Phaser.GameObjects.Text;
  private bossBarFrame!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;

  private difficulty = new DifficultySystem();
  private invincibilityTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('game');
  }

  // ── Called by createSpaceRunner after start-screen ─
  begin() {
    this.isWaiting = false;
    this.isGameOver = false;
    this.gameOverPending = false;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.lastSpawnAt = 0;
    this.nextBossScore = BOSS_SCORE_STEP;
    this.bossEnemy = null;
    this.runStartedAt = this.time.now;
    this.lastPassiveScoreAt = this.time.now;

    this.player.resetRunState();
    this.playerBullets.clear(true, true);
    this.enemyBullets.clear(true, true);
    this.enemies.clear(true, true);
    this.powerUps.clear(true, true);

    this.physics.resume();
    this.playMusic();
    this.updateHud(this.time.now);
  }

  // ── Phaser lifecycle ──────────────────────────────
  create() {
    const autoStart = this.registry.get('autoStart') as boolean | undefined;
    if (autoStart) this.registry.set('autoStart', false);

    this.isWaiting = true;
    this.isGameOver = false;
    this.gameOverPending = false;

    // Background
    this.stars = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield');
    this.stars.setAlpha(0.92);

    // Player
    this.player = new Player(this);
    this.player.resetRunState();

    // Input
    this.input.keyboard!.createCursorKeys(); // warm up

    // Groups
    this.playerBullets = this.physics.add.group({
      classType: Bullet, maxSize: 80, runChildUpdate: true,
      createCallback: (go) => { (go as Bullet).setTexture('playerBullet'); }
    });
    this.enemyBullets = this.physics.add.group({
      classType: Bullet, maxSize: 80, runChildUpdate: true,
      createCallback: (go) => { (go as Bullet).setTexture('enemyBullet'); }
    });
    this.enemies  = this.physics.add.group({ classType: Enemy,  maxSize: 40 });
    this.powerUps = this.physics.add.group({ classType: PowerUp, maxSize: 16 });

    this.createHud();
    this.createCollisions();

    // Pause until begin() is called
    this.physics.pause();

    if (autoStart) {
      // Coming back from a game-over restart
      this.time.delayedCall(50, () => this.begin());
    }
  }

  private createHud() {
    const S: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial', fontSize: '18px', color: '#f0f7e4', fontStyle: 'bold'
    };

    this.add.rectangle(GAME_WIDTH / 2, 44, GAME_WIDTH - 30, 58, 0x0b1426, 0.72)
      .setStrokeStyle(1, 0x8db34b, 0.3);

    this.hudScore  = this.add.text(18, 18, 'Score: 0', S);
    this.hudLives  = this.add.text(18, 42, `Vidas: ${PLAYER_MAX_LIVES}`, { ...S, fontSize: '16px' });
    this.hudBoss   = this.add.text(GAME_WIDTH - 18, 18, `Boss em ${BOSS_SCORE_STEP}`, { ...S, fontSize: '16px' }).setOrigin(1, 0);
    this.hudStatus = this.add.text(GAME_WIDTH - 18, 42, 'Buffs: —', { ...S, fontSize: '14px' }).setOrigin(1, 0);

    this.bossBarFrame = this.add.rectangle(GAME_WIDTH / 2, 84, GAME_WIDTH - 36, 14, 0x0e1c33, 0.9)
      .setStrokeStyle(1, 0xff8ed8, 0.55).setVisible(false);
    this.bossBarFill  = this.add.rectangle(18, 84, GAME_WIDTH - 40, 10, 0xff5bbd)
      .setOrigin(0, 0.5).setVisible(false);
  }

  private createCollisions() {
    // Player bullets → enemies
    this.physics.add.overlap(this.playerBullets, this.enemies, (b, e) => {
      const bullet = b as Bullet;
      const enemy  = e as Enemy;
      bullet.despawn();
      if (enemy.receiveDamage(bullet.damage)) {
        this.handleEnemyDestroyed(enemy);
      } else {
        enemy.setTint(0xffffff);
        this.time.delayedCall(60, () => { if (enemy.active) enemy.clearTint(); });
      }
    });

    // Enemy bullets → player
    this.physics.add.overlap(this.enemyBullets, this.player, (b) => {
      (b as Bullet).despawn();
      this.damagePlayer(1);
    });

    // Enemies → player (body collision)
    this.physics.add.overlap(this.enemies, this.player, (e) => {
      const enemy = e as Enemy;
      if (!enemy.active) return;
      enemy.disableBody(true, true);
      this.damagePlayer(enemy.collisionDamage);
    });

    // Power-ups → player
    this.physics.add.overlap(this.powerUps, this.player, (p) => {
      const powerUp = p as PowerUp;
      this.collectPowerUp(powerUp.powerType);
      powerUp.despawn();
    });
  }

  private playMusic() {
    if (!this.sound.get('bgm')) {
      this.sound.add('bgm', { volume: 0.18, loop: true }).play();
    } else {
      const bgm = this.sound.get('bgm') as Phaser.Sound.BaseSound;
      if (!bgm.isPlaying) bgm.play();
    }
  }

  // ── Main loop ─────────────────────────────────────
  update(time: number, _delta: number) {
    if (this.isWaiting) return;

    // Deferred game-over: applied AFTER physics step completes
    if (this.gameOverPending) {
      this.gameOverPending = false;
      this.doGameOver();
      return;
    }

    if (this.isGameOver) return;

    this.elapsedSeconds = (time - this.runStartedAt) / 1000;
    this.stars.tilePositionY -= 2 + this.difficulty.getMultiplier(this.elapsedSeconds) * 0.8;

    const cursors = this.input.keyboard!.createCursorKeys();
    this.player.update(cursors, time);

    this.handleShoot(time);
    this.handleSpawns(time);
    this.handleEnemyBehavior(time);
    this.handlePassiveScore(time);
    this.cleanupOffscreen();
    this.updateHud(time);
    this.checkBossTrigger();
  }

  // ── Shooting ──────────────────────────────────────
  private handleShoot(time: number) {
    if (!this.player.canShoot(time)) return;

    const dmg = this.player.isDoubleFireActive(time) ? 2 : 1;
    this.spawnPlayerBullet(this.player.x, this.player.y - 36, 0, -560, dmg);

    if (this.player.isDoubleFireActive(time)) {
      this.spawnPlayerBullet(this.player.x - 18, this.player.y - 26, -30, -560, dmg);
      this.spawnPlayerBullet(this.player.x + 18, this.player.y - 26,  30, -560, dmg);
    }

    this.sound.play('shoot', { volume: 0.18 });
    this.player.registerShot(time);
  }

  private spawnPlayerBullet(x: number, y: number, vx: number, vy: number, dmg: number) {
    const b = this.playerBullets.get() as Bullet | null;
    b?.fire(x, y, vx, vy, false, dmg);
  }

  private spawnEnemyBullet(x: number, y: number, vx: number, vy: number, dmg = 1) {
    const b = this.enemyBullets.get() as Bullet | null;
    b?.fire(x, y, vx, vy, true, dmg);
  }

  // ── Spawning ──────────────────────────────────────
  private handleSpawns(time: number) {
    if (this.bossEnemy?.active) return;
    const interval = this.difficulty.getSpawnIntervalMs(this.elapsedSeconds);
    if (time < this.lastSpawnAt + interval) return;
    this.lastSpawnAt = time;

    const spd = this.difficulty.getEnemySpeed(this.elapsedSeconds);
    if (this.difficulty.shouldSpawnAsteroid(this.elapsedSeconds)) {
      this.spawnAsteroid(spd);
    } else {
      this.spawnFighter(spd);
    }
  }

  private spawnFighter(speed: number) {
    const e = this.enemies.get() as Enemy | null;
    if (!e) return;
    const x  = Phaser.Math.Between(48, GAME_WIDTH - 48);
    const vx = Phaser.Math.Between(-28, 28);
    const hp = 1 + Math.floor(this.elapsedSeconds / 45);
    const pts = 120 + Math.floor(this.elapsedSeconds * 1.4);
    e.spawn(x, -50, 'enemy', 'fighter', hp, pts, vx, speed);
    e.fireCooldownMs = this.difficulty.getEnemyFireCooldown(this.elapsedSeconds);
  }

  private spawnAsteroid(speed: number) {
    const e = this.enemies.get() as Enemy | null;
    if (!e) return;
    const x  = Phaser.Math.Between(42, GAME_WIDTH - 42);
    const vx = Phaser.Math.Between(-24, 24);
    const hp = 2 + Math.floor(this.elapsedSeconds / 60);
    const pts = 90 + Math.floor(this.elapsedSeconds);
    e.spawn(x, -60, 'asteroid', 'asteroid', hp, pts, vx, speed + 50);
    e.setAngularVelocity(Phaser.Math.Between(-100, 100));
  }

  // ── Enemy AI ──────────────────────────────────────
  private handleEnemyBehavior(time: number) {
    this.enemies.children.iterate((child) => {
      const enemy = child as Enemy | null;
      if (!enemy?.active) return true;

      if (enemy.y > GAME_HEIGHT + 80) {
        enemy.disableBody(true, true);
        enemy.setAngularVelocity(0);
        return true;
      }

      if (enemy.kind === 'boss') {
        enemy.setVelocityX(Math.sin(time / 500) * 120);
      }

      if (enemy.canShoot(time)) {
        const dx = this.player.x - enemy.x;
        const dy = this.player.y - enemy.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const spd = enemy.kind === 'boss' ? 280 : 210;
        this.spawnEnemyBullet(enemy.x, enemy.y + 26, (dx / len) * 80, (dy / len) * spd);
        this.sound.play('enemyShoot', { volume: enemy.kind === 'boss' ? 0.25 : 0.12 });
        enemy.registerShot(time);
      }

      return true;
    });
  }

  // ── Score ─────────────────────────────────────────
  private handlePassiveScore(time: number) {
    const dt = (time - this.lastPassiveScoreAt) / 1000;
    if (dt <= 0) return;
    this.lastPassiveScoreAt = time;
    const perSec = this.difficulty.getPassiveScorePerSecond(this.elapsedSeconds);
    const mult   = this.player.isDoubleScoreActive(time) ? 2 : 1;
    this.score  += dt * Math.max(BASE_POINTS_PER_SECOND, perSec) * mult;
  }

  // ── Enemy death ───────────────────────────────────
  private handleEnemyDestroyed(enemy: Enemy) {
    const mult  = this.player.isDoubleScoreActive(this.time.now) ? 2 : 1;
    const bonus = enemy.kind === 'asteroid' ? 20 : enemy.kind === 'boss' ? 700 : 0;
    this.score += (enemy.points + bonus) * mult;

    this.sound.play('explosion', { volume: enemy.kind === 'boss' ? 0.38 : 0.22 });

    // Flash circle
    const r = enemy.kind === 'boss' ? 32 : 16;
    const circle = this.add.circle(enemy.x, enemy.y, r, 0xff83cf, 0.8).setDepth(20);
    this.tweens.add({
      targets: circle, alpha: 0, scaleX: 2.5, scaleY: 2.5,
      duration: 220, ease: 'Power2',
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
    const type: PowerUpType = roll < 0.33 ? 'shield' : roll < 0.66 ? 'double_fire' : 'double_score';
    pu.spawn(enemy.x, enemy.y, type, 130);
  }

  private collectPowerUp(type: PowerUpType) {
    const now = this.time.now;
    if (type === 'shield')       this.player.shieldUntil      = now + 6000;
    else if (type === 'double_fire')  this.player.doubleFireUntil  = now + 6000;
    else                         this.player.doubleScoreUntil = now + 6000;
    this.sound.play('pickup', { volume: 0.2 });
  }

  // ── Damage ────────────────────────────────────────
  private damagePlayer(amount: number) {
    const now = this.time.now;
    if (this.isGameOver || this.gameOverPending) return;
    if (this.player.isShieldActive(now) || this.player.isInvincible(now)) return;

    // Grant invincibility immediately so same-frame multi-bullet hits don't stack
    this.player.invincibleUntil = now + 1600;

    this.player.lives -= amount;
    this.sound.play('hit', { volume: 0.22 });
    this.cameras.main.shake(90, 0.007);

    if (this.player.lives <= 0) {
      // Don't call gameOver() synchronously inside a physics callback —
      // set a flag and handle it at the top of the next update() frame.
      this.gameOverPending = true;
    } else {
      this.startInvincibilityFlash(1600);
    }
  }

  private startInvincibilityFlash(durationMs: number) {
    this.invincibilityTimer?.destroy();
    // Use tint flash (red ↔ normal) so the player stays visible
    let tinted = false;
    this.invincibilityTimer = this.time.addEvent({
      delay: 120, repeat: Math.floor(durationMs / 120),
      callback: () => {
        if (!this.player?.active) return;
        tinted = !tinted;
        if (tinted) this.player.setTint(0xff4444);
        else         this.player.clearTint();
      }
    });
    this.time.delayedCall(durationMs + 50, () => {
      if (this.player?.active) { this.player.clearTint(); this.player.setAlpha(1); }
    });
  }

  // ── Game over ─────────────────────────────────────
  private doGameOver() {
    this.isGameOver = true;
    this.invincibilityTimer?.destroy();
    this.physics.pause();
    this.sound.get('bgm')?.stop();

    const cb = this.registry.get('onGameOver') as
      ((score: number, duration: number) => void) | undefined;
    cb?.(Math.floor(this.score), Math.floor(this.elapsedSeconds));
  }

  // ── HUD ───────────────────────────────────────────
  private updateHud(time: number) {
    this.hudScore.setText(`Score: ${Math.floor(this.score)}`);
    this.hudLives.setText(`Vidas: ${this.player.lives}`);

    if (this.bossEnemy?.active) {
      this.hudBoss.setText('Boss ativo!');
      this.bossBarFrame.setVisible(true);
      this.bossBarFill.setVisible(true);
      const maxW  = GAME_WIDTH - 40;
      const maxHp = 18 + Math.floor(this.nextBossScore / 450);
      this.bossBarFill.width = maxW * Phaser.Math.Clamp(this.bossEnemy.hp / maxHp, 0, 1);
    } else {
      this.hudBoss.setText(`Boss em ${this.nextBossScore}`);
    }

    const buffs: string[] = [];
    if (this.player.isShieldActive(time))      buffs.push('escudo');
    if (this.player.isDoubleFireActive(time))   buffs.push('tiro 2×');
    if (this.player.isDoubleScoreActive(time))  buffs.push('score 2×');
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
  }
}
