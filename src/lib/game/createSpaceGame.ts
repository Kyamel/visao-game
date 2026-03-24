import Phaser from 'phaser';

export type GameOverPayload = {
	score: number;
	lives: number;
	duration: number;
};

type CreateSpaceGameOptions = {
	parent: HTMLElement;
	onScoreChange: (score: number) => void;
	onLivesChange: (lives: number) => void;
	onTimeChange: (seconds: number) => void;
	onGameOver: (payload: GameOverPayload) => void;
};

type RegistryData = {
	score: number;
	lives: number;
	weaponLevel: number;
	startedAt: number;
	finished: boolean;
};

const GAME_WIDTH = 1280;
const GAME_HEIGHT = 720;

class MainScene extends Phaser.Scene {
	private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
	private wasd!: Record<'W' | 'A' | 'S' | 'D' | 'SPACE', Phaser.Input.Keyboard.Key>;

	private player!: Phaser.Physics.Arcade.Image;
	private bullets!: Phaser.Physics.Arcade.Group;
	private enemies!: Phaser.Physics.Arcade.Group;
	private enemyBullets!: Phaser.Physics.Arcade.Group;
	private powerUps!: Phaser.Physics.Arcade.Group;

	private fireCooldown = 0;
	private enemySpawnTimer = 0;
	private powerUpSpawnTimer = 0;
	private enemyShotTimer = 0;

	private elapsedSeconds = 0;
	private lastSecondMark = 0;

	private options!: CreateSpaceGameOptions;

	constructor() {
		super('main');
	}

	create() {
		this.options = this.game.registry.get('bridge');

		this.createTextures();
		this.createBackground();

		this.player = this.physics.add.image(140, GAME_HEIGHT / 2, 'player');
		this.player.setCollideWorldBounds(true);
		this.player.setDrag(600, 600);
		this.player.setMaxVelocity(420, 420);

		this.bullets = this.physics.add.group({
			classType: Phaser.Physics.Arcade.Image,
			maxSize: 120,
			runChildUpdate: false
		});

		this.enemies = this.physics.add.group({
			classType: Phaser.Physics.Arcade.Image,
			maxSize: 100,
			runChildUpdate: false
		});

		this.enemyBullets = this.physics.add.group({
			classType: Phaser.Physics.Arcade.Image,
			maxSize: 120,
			runChildUpdate: false
		});

		this.powerUps = this.physics.add.group({
			classType: Phaser.Physics.Arcade.Image,
			maxSize: 20,
			runChildUpdate: false
		});

		this.cursors = this.input.keyboard!.createCursorKeys();
		this.wasd = this.input.keyboard!.addKeys({
			W: Phaser.Input.Keyboard.KeyCodes.W,
			A: Phaser.Input.Keyboard.KeyCodes.A,
			S: Phaser.Input.Keyboard.KeyCodes.S,
			D: Phaser.Input.Keyboard.KeyCodes.D,
			SPACE: Phaser.Input.Keyboard.KeyCodes.SPACE
		}) as Record<'W' | 'A' | 'S' | 'D' | 'SPACE', Phaser.Input.Keyboard.Key>;

		this.physics.add.overlap(
			this.bullets,
			this.enemies,
			this.handleBulletHitsEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
			undefined,
			this
		);

		this.physics.add.overlap(
			this.player,
			this.enemies,
			this.handlePlayerHitsEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
			undefined,
			this
		);

		this.physics.add.overlap(
			this.player,
			this.enemyBullets,
			this.handlePlayerHitsEnemyBullet as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
			undefined,
			this
		);

		this.physics.add.overlap(
			this.player,
			this.powerUps,
			this.handlePlayerGetsPowerUp as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
			undefined,
			this
		);

		this.game.registry.set('state', {
			score: 0,
			lives: 3,
			weaponLevel: 1,
			startedAt: this.time.now,
			finished: false
		} satisfies RegistryData);

		this.options.onScoreChange(0);
		this.options.onLivesChange(3);
		this.options.onTimeChange(0);

		this.add.text(20, 20, 'WASD / Setas para mover', {
			fontFamily: 'Arial',
			fontSize: '20px',
			color: '#ffffff'
		});

		this.add.text(20, 48, 'Espaço para atirar', {
			fontFamily: 'Arial',
			fontSize: '20px',
			color: '#ffffff'
		});
	}

	update(_: number, delta: number) {
		const state = this.getState();
		if (state.finished) return;

		this.handleMovement();
		this.handleFire(delta);
		this.handleSpawns(delta);
		this.updateElapsedTime();
		this.cleanupOffscreenObjects();
	}

	private createTextures() {
		if (!this.textures.exists('player')) {
			const g = this.make.graphics({ x: 0, y: 0 });

			g.clear();
			g.fillStyle(0x5bbcff);
			g.fillTriangle(0, 20, 44, 10, 44, 30);
			g.generateTexture('player', 44, 40);

			g.clear();
			g.fillStyle(0xffe066);
			g.fillRect(0, 0, 16, 4);
			g.generateTexture('bullet', 16, 4);

			g.clear();
			g.fillStyle(0xff5d73);
			g.fillTriangle(36, 20, 0, 0, 0, 40);
			g.generateTexture('enemy', 36, 40);

			g.clear();
			g.fillStyle(0xffb347);
			g.fillRect(0, 0, 12, 4);
			g.generateTexture('enemyBullet', 12, 4);

			g.clear();
			g.fillStyle(0x6dff8b);
			g.fillCircle(12, 12, 12);
			g.generateTexture('healPowerUp', 24, 24);

			g.clear();
			g.fillStyle(0xbd7bff);
			g.fillCircle(12, 12, 12);
			g.generateTexture('weaponPowerUp', 24, 24);

			g.destroy();
		}
	}

	private createBackground() {
		this.cameras.main.setBackgroundColor('#040b18');

		for (let i = 0; i < 150; i++) {
			const x = Phaser.Math.Between(0, GAME_WIDTH);
			const y = Phaser.Math.Between(0, GAME_HEIGHT);
			const r = Phaser.Math.Between(1, 2);
			const a = Phaser.Math.FloatBetween(0.3, 1);

			const star = this.add.circle(x, y, r, 0xffffff, a);
			this.tweens.add({
				targets: star,
				alpha: { from: a, to: Math.max(0.2, a - 0.35) },
				duration: Phaser.Math.Between(700, 1800),
				yoyo: true,
				repeat: -1
			});
		}
	}

	private handleMovement() {
		const left = this.cursors.left.isDown || this.wasd.A.isDown;
		const right = this.cursors.right.isDown || this.wasd.D.isDown;
		const up = this.cursors.up.isDown || this.wasd.W.isDown;
		const down = this.cursors.down.isDown || this.wasd.S.isDown;

		const speed = 320;
		let vx = 0;
		let vy = 0;

		if (left) vx -= speed;
		if (right) vx += speed;
		if (up) vy -= speed;
		if (down) vy += speed;

		if (vx !== 0 && vy !== 0) {
			const factor = Math.SQRT1_2;
			vx *= factor;
			vy *= factor;
		}

		this.player.setVelocity(vx, vy);
	}

	private handleFire(delta: number) {
		this.fireCooldown -= delta;

		const isFiring = this.cursors.space.isDown || this.wasd.SPACE.isDown;
		if (!isFiring || this.fireCooldown > 0) return;

		const state = this.getState();
		const weaponLevel = state.weaponLevel;

		if (weaponLevel === 1) {
			this.spawnPlayerBullet(this.player.x + 30, this.player.y, 700, 0);
		} else if (weaponLevel === 2) {
			this.spawnPlayerBullet(this.player.x + 30, this.player.y - 8, 700, -20);
			this.spawnPlayerBullet(this.player.x + 30, this.player.y + 8, 700, 20);
		} else {
			this.spawnPlayerBullet(this.player.x + 30, this.player.y, 760, 0);
			this.spawnPlayerBullet(this.player.x + 30, this.player.y - 10, 720, -50);
			this.spawnPlayerBullet(this.player.x + 30, this.player.y + 10, 720, 50);
		}

		this.fireCooldown = Math.max(110, 220 - weaponLevel * 30);
	}

	private spawnPlayerBullet(x: number, y: number, vx: number, vy: number) {
		const bullet = this.bullets.get(x, y, 'bullet') as Phaser.Physics.Arcade.Image | null;
		if (!bullet) return;

		bullet.setActive(true).setVisible(true);
		bullet.enableBody(true, x, y, true, true);
		bullet.setVelocity(vx, vy);
		bullet.setImmovable(true);
	}

	private handleSpawns(delta: number) {
		this.enemySpawnTimer += delta;
		this.enemyShotTimer += delta;
		this.powerUpSpawnTimer += delta;

		const state = this.getState();
		const difficulty = 1 + Math.floor(this.elapsedSeconds / 15);

		const enemySpawnEvery = Math.max(280, 1000 - difficulty * 70);
		if (this.enemySpawnTimer >= enemySpawnEvery) {
			this.enemySpawnTimer = 0;
			this.spawnEnemy(difficulty);
		}

		const enemyShotEvery = Math.max(600, 1600 - difficulty * 90);
		if (this.enemyShotTimer >= enemyShotEvery) {
			this.enemyShotTimer = 0;
			this.enemyFire();
		}

		if (this.powerUpSpawnTimer >= 9000) {
			this.powerUpSpawnTimer = 0;
			this.spawnPowerUp();
		}

		if (state.weaponLevel > 1 && this.elapsedSeconds > 0 && this.elapsedSeconds % 20 === 0) {
			// leve decay para não deixar a arma forte permanente
			this.game.registry.set('state', {
				...state,
				weaponLevel: Math.max(1, state.weaponLevel - 1)
			} satisfies RegistryData);
		}
	}

	private spawnEnemy(difficulty: number) {
		const y = Phaser.Math.Between(50, GAME_HEIGHT - 50);
		const x = GAME_WIDTH + 40;
		const enemy = this.enemies.get(x, y, 'enemy') as Phaser.Physics.Arcade.Image | null;
		if (!enemy) return;

		enemy.setActive(true).setVisible(true);
		enemy.enableBody(true, x, y, true, true);

		const speed = Phaser.Math.Between(180, 260 + difficulty * 18);
		const drift = Phaser.Math.Between(-40, 40);

		enemy.setVelocity(-speed, drift);
		enemy.setData('hp', Math.min(3, 1 + Math.floor(difficulty / 3)));
	}

	private enemyFire() {
		const children = this.enemies.getChildren() as Phaser.Physics.Arcade.Image[];
		const alive = children.filter((enemy) => enemy.active);

		if (alive.length === 0) return;

		const shooter = Phaser.Utils.Array.GetRandom(alive);
		const bullet = this.enemyBullets.get(shooter.x - 20, shooter.y, 'enemyBullet') as
			| Phaser.Physics.Arcade.Image
			| null;

		if (!bullet) return;

		bullet.setActive(true).setVisible(true);
		bullet.enableBody(true, shooter.x - 20, shooter.y, true, true);

		const angle = Phaser.Math.Angle.Between(
			shooter.x,
			shooter.y,
			this.player.x,
			this.player.y
		);

		const speed = 280;
		bullet.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
	}

	private spawnPowerUp() {
		const x = GAME_WIDTH + 30;
		const y = Phaser.Math.Between(60, GAME_HEIGHT - 60);
		const key = Math.random() < 0.55 ? 'weaponPowerUp' : 'healPowerUp';

		const powerUp = this.powerUps.get(x, y, key) as Phaser.Physics.Arcade.Image | null;
		if (!powerUp) return;

		powerUp.setTexture(key);
		powerUp.setActive(true).setVisible(true);
		powerUp.enableBody(true, x, y, true, true);
		powerUp.setVelocity(-190, Phaser.Math.Between(-20, 20));
		powerUp.setData('kind', key);
	}

	private handleBulletHitsEnemy(
		bulletObj: Phaser.GameObjects.GameObject,
		enemyObj: Phaser.GameObjects.GameObject
	) {
		const bullet = bulletObj as Phaser.Physics.Arcade.Image;
		const enemy = enemyObj as Phaser.Physics.Arcade.Image;

		if (!bullet.active || !enemy.active) return;

		bullet.disableBody(true, true);

		const hp = Number(enemy.getData('hp') ?? 1) - 1;
		if (hp > 0) {
			enemy.setData('hp', hp);
			return;
		}

		enemy.disableBody(true, true);

		const state = this.getState();
		const nextScore = state.score + 100;
		this.game.registry.set('state', {
			...state,
			score: nextScore
		} satisfies RegistryData);
		this.options.onScoreChange(nextScore);
	}

	private handlePlayerHitsEnemy(
		playerObj: Phaser.GameObjects.GameObject,
		enemyObj: Phaser.GameObjects.GameObject
	) {
		const player = playerObj as Phaser.Physics.Arcade.Image;
		const enemy = enemyObj as Phaser.Physics.Arcade.Image;

		if (!player.active || !enemy.active) return;

		enemy.disableBody(true, true);
		this.damagePlayer(1);
	}

	private handlePlayerHitsEnemyBullet(
		playerObj: Phaser.GameObjects.GameObject,
		bulletObj: Phaser.GameObjects.GameObject
	) {
		const player = playerObj as Phaser.Physics.Arcade.Image;
		const bullet = bulletObj as Phaser.Physics.Arcade.Image;

		if (!player.active || !bullet.active) return;

		bullet.disableBody(true, true);
		this.damagePlayer(1);
	}

	private handlePlayerGetsPowerUp(
		playerObj: Phaser.GameObjects.GameObject,
		powerUpObj: Phaser.GameObjects.GameObject
	) {
		const player = playerObj as Phaser.Physics.Arcade.Image;
		const powerUp = powerUpObj as Phaser.Physics.Arcade.Image;

		if (!player.active || !powerUp.active) return;

		const kind = String(powerUp.getData('kind') ?? '');
		powerUp.disableBody(true, true);

		const state = this.getState();

		if (kind === 'healPowerUp') {
			const nextLives = Math.min(5, state.lives + 1);
			this.game.registry.set('state', {
				...state,
				lives: nextLives
			} satisfies RegistryData);
			this.options.onLivesChange(nextLives);
			return;
		}

		const nextWeaponLevel = Math.min(3, state.weaponLevel + 1);
		this.game.registry.set('state', {
			...state,
			weaponLevel: nextWeaponLevel
		} satisfies RegistryData);
	}

	private damagePlayer(amount: number) {
		const state = this.getState();
		if (state.finished) return;

		const nextLives = Math.max(0, state.lives - amount);
		this.game.registry.set('state', {
			...state,
			lives: nextLives
		} satisfies RegistryData);

		this.options.onLivesChange(nextLives);

		this.tweens.add({
			targets: this.player,
			alpha: 0.35,
			duration: 80,
			yoyo: true,
			repeat: 3
		});

		if (nextLives <= 0) {
			this.finishGame();
		}
	}

	private finishGame() {
		const state = this.getState();
		if (state.finished) return;

		const finalState: RegistryData = {
			...state,
			finished: true
		};

		this.game.registry.set('state', finalState);

		this.physics.pause();
		this.player.setTint(0xff4d6d);
		this.player.setVelocity(0, 0);

		const duration = Math.max(1, Math.floor((this.time.now - finalState.startedAt) / 1000));

		this.time.delayedCall(600, () => {
			this.options.onGameOver({
				score: finalState.score,
				lives: finalState.lives,
				duration
			});
		});
	}

	private updateElapsedTime() {
		const state = this.getState();
		const seconds = Math.floor((this.time.now - state.startedAt) / 1000);

		if (seconds !== this.lastSecondMark) {
			this.lastSecondMark = seconds;
			this.elapsedSeconds = seconds;
			this.options.onTimeChange(seconds);
		}
	}

	private cleanupOffscreenObjects() {
		const groups = [this.bullets, this.enemies, this.enemyBullets, this.powerUps];

		for (const group of groups) {
			const children = group.getChildren() as Phaser.Physics.Arcade.Image[];
			for (const child of children) {
				if (!child.active) continue;

				if (
					child.x < -100 ||
					child.x > GAME_WIDTH + 100 ||
					child.y < -100 ||
					child.y > GAME_HEIGHT + 100
				) {
					child.disableBody(true, true);
				}
			}
		}
	}

	private getState(): RegistryData {
		return this.game.registry.get('state') as RegistryData;
	}
}

export function createSpaceGame(options: CreateSpaceGameOptions) {
	return new Phaser.Game({
		type: Phaser.AUTO,
		parent: options.parent,
		width: GAME_WIDTH,
		height: GAME_HEIGHT,
		backgroundColor: '#040b18',
		physics: {
			default: 'arcade',
			arcade: {
				debug: false
			}
		},
		scale: {
			mode: Phaser.Scale.FIT,
			autoCenter: Phaser.Scale.CENTER_BOTH
		},
		scene: [MainScene],
		callbacks: {
			postBoot(game) {
				game.registry.set('bridge', options);
			}
		}
	});
}