import Phaser from 'phaser';
import '../ui.css';
import { BASE_POINTS_PER_SECOND, BOSS_SCORE_STEP, GAME_HEIGHT, GAME_WIDTH, PLAYER_MAX_LIVES } from '../config';
import { Bullet } from '../entities/Bullet';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { DifficultySystem } from '../systems/DifficultySystem';
import { saveScoreMock } from '../services';
export class GameScene extends Phaser.Scene {
    constructor() {
        super('game');
        Object.defineProperty(this, "cursors", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "player", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "stars", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "playerBullets", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "enemyBullets", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "enemies", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "powerUps", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "difficulty", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new DifficultySystem()
        });
        Object.defineProperty(this, "score", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "elapsedSeconds", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "lastSpawnAt", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "nextBossScore", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: BOSS_SCORE_STEP
        });
        Object.defineProperty(this, "bossEnemy", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: null
        });
        Object.defineProperty(this, "isGameOver", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "runStartedAt", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "lastPassiveScoreAt", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "hud", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "bossBarFrame", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "bossBarFill", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "overlay", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
    }
    create() {
        this.isGameOver = false;
        this.score = 0;
        this.elapsedSeconds = 0;
        this.lastSpawnAt = 0;
        this.nextBossScore = BOSS_SCORE_STEP;
        this.bossEnemy = null;
        this.runStartedAt = this.time.now;
        this.lastPassiveScoreAt = this.time.now;
        this.stars = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield');
        this.stars.setAlpha(0.92);
        this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x7fb04d, 0.06);
        this.player = new Player(this);
        this.player.resetRunState();
        this.cursors = this.input.keyboard.createCursorKeys();
        this.playerBullets = this.physics.add.group({
            classType: Bullet,
            maxSize: 80,
            runChildUpdate: true,
            createCallback: (go) => {
                const bullet = go;
                bullet.setTexture('playerBullet');
            }
        });
        this.enemyBullets = this.physics.add.group({
            classType: Bullet,
            maxSize: 80,
            runChildUpdate: true,
            createCallback: (go) => {
                const bullet = go;
                bullet.setTexture('enemyBullet');
            }
        });
        this.enemies = this.physics.add.group({
            classType: Enemy,
            maxSize: 40
        });
        this.powerUps = this.physics.add.group({
            classType: PowerUp,
            maxSize: 16
        });
        this.createHud();
        this.createCollisions();
        this.playMusic();
    }
    createHud() {
        const panelStyle = {
            fontFamily: 'Arial',
            fontSize: '18px',
            color: '#f8faf4',
            fontStyle: 'bold'
        };
        this.add.rectangle(GAME_WIDTH / 2, 44, GAME_WIDTH - 30, 58, 0x0b1426, 0.72)
            .setStrokeStyle(1, 0x97c14f, 0.35);
        this.hud = {
            score: this.add.text(18, 18, 'Score: 0', panelStyle),
            lives: this.add.text(18, 42, `Vidas: ${PLAYER_MAX_LIVES}`, { ...panelStyle, fontSize: '16px' }),
            boss: this.add.text(GAME_WIDTH - 18, 18, 'Boss em 1000', { ...panelStyle, fontSize: '16px' }).setOrigin(1, 0),
            status: this.add.text(GAME_WIDTH - 18, 42, 'Buffs: nenhum', { ...panelStyle, fontSize: '14px' }).setOrigin(1, 0)
        };
        this.bossBarFrame = this.add.rectangle(GAME_WIDTH / 2, 84, GAME_WIDTH - 36, 14, 0x0e1c33, 0.9)
            .setStrokeStyle(1, 0xff8ed8, 0.55)
            .setVisible(false);
        this.bossBarFill = this.add.rectangle(18, 84, GAME_WIDTH - 40, 10, 0xff5bbd, 1)
            .setOrigin(0, 0.5)
            .setVisible(false);
    }
    createCollisions() {
        this.physics.add.overlap(this.playerBullets, this.enemies, (bulletObject, enemyObject) => {
            const bullet = bulletObject;
            const enemy = enemyObject;
            bullet.despawn();
            if (enemy.receiveDamage(bullet.damage)) {
                this.handleEnemyDestroyed(enemy);
            }
            else {
                enemy.setTint(0xffffff);
                this.time.delayedCall(60, () => enemy.clearTint());
            }
        });
        this.physics.add.overlap(this.enemyBullets, this.player, (bulletObject) => {
            const bullet = bulletObject;
            bullet.despawn();
            this.damagePlayer(1);
        });
        this.physics.add.overlap(this.enemies, this.player, (_, enemyObject) => {
            const enemy = enemyObject;
            enemy.disableBody(true, true);
            this.damagePlayer(enemy.collisionDamage);
        });
        this.physics.add.overlap(this.powerUps, this.player, (powerObject) => {
            const powerUp = powerObject;
            this.collectPowerUp(powerUp.powerType);
            powerUp.despawn();
        });
    }
    playMusic() {
        if (!this.sound.get('bgm')) {
            const bgm = this.sound.add('bgm', { volume: 0.18, loop: true });
            bgm.play();
        }
    }
    update(time, delta) {
        if (this.isGameOver)
            return;
        this.elapsedSeconds = (time - this.runStartedAt) / 1000;
        this.stars.tilePositionY -= 2 + this.difficulty.getMultiplier(this.elapsedSeconds) * 0.8;
        this.player.update(this.cursors, time);
        this.handleShoot(time);
        this.handleSpawns(time);
        this.handleEnemyBehavior(time);
        this.handlePassiveScore(time);
        this.cleanupGroups();
        this.updateHud(time);
        this.checkBossTrigger();
    }
    handleShoot(time) {
        if (!this.player.canShoot(time))
            return;
        const damage = this.player.isDoubleFireActive(time) ? 2 : 1;
        this.spawnPlayerBullet(this.player.x, this.player.y - 36, 0, -560, damage);
        if (this.player.isDoubleFireActive(time)) {
            this.spawnPlayerBullet(this.player.x - 18, this.player.y - 26, -30, -560, damage);
            this.spawnPlayerBullet(this.player.x + 18, this.player.y - 26, 30, -560, damage);
        }
        this.sound.play('shoot', { volume: 0.18 });
        this.player.registerShot(time);
    }
    spawnPlayerBullet(x, y, velocityX, velocityY, damage) {
        const bullet = this.playerBullets.get();
        if (!bullet)
            return;
        bullet.fire(x, y, velocityX, velocityY, false, damage);
    }
    spawnEnemyBullet(x, y, velocityX, velocityY, damage = 1) {
        const bullet = this.enemyBullets.get();
        if (!bullet)
            return;
        bullet.fire(x, y, velocityX, velocityY, true, damage);
    }
    handleSpawns(time) {
        if (this.bossEnemy?.active)
            return;
        const interval = this.difficulty.getSpawnIntervalMs(this.elapsedSeconds);
        if (time < this.lastSpawnAt + interval)
            return;
        this.lastSpawnAt = time;
        const speed = this.difficulty.getEnemySpeed(this.elapsedSeconds);
        const spawnAsteroid = this.difficulty.shouldSpawnAsteroid(this.elapsedSeconds);
        if (spawnAsteroid) {
            this.spawnAsteroid(speed);
        }
        else {
            this.spawnFighter(speed);
        }
    }
    spawnFighter(speed) {
        const enemy = this.enemies.get();
        if (!enemy)
            return;
        const x = Phaser.Math.Between(48, GAME_WIDTH - 48);
        const velocityX = Phaser.Math.Between(-28, 28);
        const hp = 1 + Math.floor(this.elapsedSeconds / 45);
        const points = 120 + Math.floor(this.elapsedSeconds * 1.4);
        enemy.spawn(x, -50, 'enemy', 'fighter', hp, points, velocityX, speed);
        enemy.fireCooldownMs = this.difficulty.getEnemyFireCooldown(this.elapsedSeconds);
    }
    spawnAsteroid(speed) {
        const enemy = this.enemies.get();
        if (!enemy)
            return;
        const x = Phaser.Math.Between(42, GAME_WIDTH - 42);
        const velocityX = Phaser.Math.Between(-24, 24);
        const hp = 2 + Math.floor(this.elapsedSeconds / 60);
        const points = 90 + Math.floor(this.elapsedSeconds);
        enemy.spawn(x, -60, 'asteroid', 'asteroid', hp, points, velocityX, speed + 50);
        enemy.setAngularVelocity(Phaser.Math.Between(-100, 100));
    }
    handleEnemyBehavior(time) {
        this.enemies.children.iterate((child) => {
            const enemy = child;
            if (!enemy?.active)
                return true;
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
                const normalizer = Math.max(1, Math.hypot(dx, dy));
                const bulletSpeed = enemy.kind === 'boss' ? 280 : 210;
                const bulletDamage = enemy.kind === 'boss' ? 1 : 1;
                this.spawnEnemyBullet(enemy.x, enemy.y + 26, (dx / normalizer) * 80, (dy / normalizer) * bulletSpeed, bulletDamage);
                this.sound.play('enemyShoot', { volume: enemy.kind === 'boss' ? 0.25 : 0.12 });
                enemy.registerShot(time);
            }
            return true;
        });
    }
    handlePassiveScore(time) {
        const deltaSeconds = (time - this.lastPassiveScoreAt) / 1000;
        if (deltaSeconds <= 0)
            return;
        this.lastPassiveScoreAt = time;
        const perSecond = this.difficulty.getPassiveScorePerSecond(this.elapsedSeconds);
        const buffMultiplier = this.player.isDoubleScoreActive(time) ? 2 : 1;
        this.score += deltaSeconds * Math.max(BASE_POINTS_PER_SECOND, perSecond) * buffMultiplier;
    }
    handleEnemyDestroyed(enemy) {
        const time = this.time.now;
        const scoreMultiplier = this.player.isDoubleScoreActive(time) ? 2 : 1;
        const extra = enemy.kind === 'asteroid' ? 20 : enemy.kind === 'boss' ? 700 : 0;
        this.score += (enemy.points + extra) * scoreMultiplier;
        this.sound.play('explosion', { volume: enemy.kind === 'boss' ? 0.38 : 0.22 });
        this.add.circle(enemy.x, enemy.y, enemy.kind === 'boss' ? 28 : 14, 0xff83cf, 0.7)
            .setDepth(20);
        this.tweens.add({
            targets: this.children.getByName('') ?? [],
            duration: 0
        });
        if (enemy.kind === 'boss') {
            this.bossEnemy = null;
            this.bossBarFrame.setVisible(false);
            this.bossBarFill.setVisible(false);
            this.hud.boss.setText(`Próximo boss em ${this.nextBossScore}`);
        }
        else {
            this.trySpawnPowerUp(enemy);
        }
    }
    trySpawnPowerUp(enemy) {
        const chance = enemy.kind === 'asteroid' ? 0.2 : 0.1;
        if (Math.random() > chance)
            return;
        const powerUp = this.powerUps.get();
        if (!powerUp)
            return;
        const roll = Math.random();
        const powerType = roll < 0.33 ? 'shield' : roll < 0.66 ? 'double_fire' : 'double_score';
        powerUp.spawn(enemy.x, enemy.y, powerType, 130);
    }
    collectPowerUp(powerType) {
        const duration = 6000;
        const now = this.time.now;
        if (powerType === 'shield') {
            this.player.shieldUntil = now + duration;
        }
        else if (powerType === 'double_fire') {
            this.player.doubleFireUntil = now + duration;
        }
        else {
            this.player.doubleScoreUntil = now + duration;
        }
        this.sound.play('pickup', { volume: 0.2 });
    }
    damagePlayer(amount) {
        const now = this.time.now;
        if (this.player.isShieldActive(now) || this.isGameOver)
            return;
        this.player.lives -= amount;
        this.sound.play('hit', { volume: 0.22 });
        this.cameras.main.shake(100, 0.006);
        this.player.setTint(0xff8a8a);
        this.time.delayedCall(120, () => this.player.clearTint());
        if (this.player.lives <= 0) {
            this.gameOver();
        }
    }
    updateHud(time) {
        this.hud.score.setText(`Score: ${Math.floor(this.score)}`);
        this.hud.lives.setText(`Vidas: ${this.player.lives}`);
        if (this.bossEnemy?.active) {
            this.hud.boss.setText('Boss ativo');
            this.bossBarFrame.setVisible(true);
            this.bossBarFill.setVisible(true);
            const maxWidth = GAME_WIDTH - 40;
            const maxBossHp = 18 + Math.floor(this.nextBossScore / 450);
            const hpRatio = Phaser.Math.Clamp(this.bossEnemy.hp / maxBossHp, 0, 1);
            this.bossBarFill.width = maxWidth * hpRatio;
        }
        else {
            this.hud.boss.setText(`Boss em ${this.nextBossScore}`);
        }
        const buffs = [];
        if (this.player.isShieldActive(time))
            buffs.push('escudo');
        if (this.player.isDoubleFireActive(time))
            buffs.push('tiro 2x');
        if (this.player.isDoubleScoreActive(time))
            buffs.push('score 2x');
        this.hud.status.setText(`Buffs: ${buffs.length ? buffs.join(' · ') : 'nenhum'}`);
    }
    checkBossTrigger() {
        if (this.bossEnemy?.active)
            return;
        if (this.score < this.nextBossScore)
            return;
        const boss = this.enemies.get();
        if (!boss)
            return;
        const hp = 18 + Math.floor(this.nextBossScore / 450);
        boss.spawn(GAME_WIDTH * 0.5, 120, 'boss', 'boss', hp, 900, 0, 30);
        boss.fireCooldownMs = Math.max(450, 900 - Math.floor(this.elapsedSeconds * 6));
        this.bossEnemy = boss;
        this.nextBossScore += BOSS_SCORE_STEP;
        this.sound.play('boss', { volume: 0.24 });
    }
    cleanupGroups() {
        this.powerUps.children.iterate((child) => {
            const power = child;
            if (!power?.active)
                return true;
            if (power.y > GAME_HEIGHT + 60) {
                power.despawn();
            }
            return true;
        });
    }
    gameOver() {
        this.isGameOver = true;
        this.physics.pause();
        this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040810, 0.68).setDepth(50);
        const overlayHtml = `
      <div class="game-over-card">
        <h2>Fim da run</h2>
        <p>Você fez <strong>${Math.floor(this.score)} pontos</strong>. Digite seu nome e, se quiser, vincule um e-mail para ranking institucional depois.</p>
        <form id="score-form">
          <label>
            Nome do player
            <input id="player-name" name="player-name" maxlength="24" required placeholder="Ex.: Lucas" />
          </label>
          <label>
            E-mail (opcional)
            <input id="player-email" name="player-email" type="email" placeholder="voce@ufop.edu.br" />
          </label>
          <div class="status-text" id="status-text"></div>
          <div class="game-over-actions">
            <button class="btn-primary" type="submit">Salvar score</button>
            <button class="btn-secondary" type="button" id="play-again-btn">Jogar de novo</button>
          </div>
        </form>
      </div>
    `;
        this.overlay = this.add.dom(GAME_WIDTH / 2, GAME_HEIGHT / 2).createFromHTML(overlayHtml);
        this.overlay.setDepth(60);
        const form = this.overlay.node.querySelector('#score-form');
        const replayButton = this.overlay.node.querySelector('#play-again-btn');
        const statusText = this.overlay.node.querySelector('#status-text');
        const playerNameInput = this.overlay.node.querySelector('#player-name');
        const playerEmailInput = this.overlay.node.querySelector('#player-email');
        playerNameInput.focus();
        replayButton.addEventListener('click', () => {
            this.scene.restart();
        });
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const playerName = playerNameInput.value.trim();
            const email = playerEmailInput.value.trim();
            if (!playerName) {
                statusText.textContent = 'Digite um nome para salvar.';
                return;
            }
            statusText.textContent = 'Salvando no mock da API...';
            try {
                const response = await saveScoreMock({
                    playerName,
                    email: email || undefined,
                    score: Math.floor(this.score),
                    verifiedInstitutionalEmail: false
                });
                statusText.textContent = `${response.message} Rank provisório: #${response.rank}.`;
                form.querySelector('button[type="submit"]')?.setAttribute('disabled', 'true');
            }
            catch (error) {
                console.error(error);
                statusText.textContent = 'Falha ao salvar. Tente novamente.';
            }
        });
    }
}
