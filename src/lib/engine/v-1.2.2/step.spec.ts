import { describe, expect, it } from 'vitest';
import { EnemyKind } from '$lib/engine/types';
import { createInitialWorld } from './world';
import { step } from './step';
import { BULLET_OFFSCREEN, WORLD_H, WORLD_W } from './constants';

describe('engine v1.0.1 asteroid gravity', () => {
	it('curves player bullets around golden asteroids but does not curve enemy bullets', () => {
		const world = createInitialWorld('8a91d4c2');

		world.enemies = [
			{
				id: 1,
				kind: EnemyKind.GoldenAsteroid,
				x: 100,
				y: 100,
				vx: 0,
				vy: 0,
				hp: 4,
				maxHp: 4,
				points: 640,
				fireCdTicks: 9999,
				lastShotTick: 0
			}
		];
		world.playerBullets = [{ id: 2, x: 60, y: 100, vx: 0, vy: -1, damage: 1 }];
		world.enemyBullets = [{ id: 3, x: 60, y: 100, vx: 0, vy: 1, damage: 1 }];

		step(world, 0);

		expect(world.playerBullets).toHaveLength(1);
		expect(world.enemyBullets).toHaveLength(1);
		expect(world.playerBullets[0].vx).toBeGreaterThan(0);
		expect(world.enemyBullets[0].vx).toBe(0);
		expect(world.enemyBullets[0].vy).toBe(1);
	});

	it('keeps orbiting golden-asteroid bullets on their own movement system', () => {
		const world = createInitialWorld('8a91d4c2');

		world.enemies = [
			{
				id: 10,
				kind: EnemyKind.GoldenAsteroid,
				x: 200,
				y: 200,
				vx: 0,
				vy: 0,
				hp: 4,
				maxHp: 4,
				points: 640,
				fireCdTicks: 9999,
				lastShotTick: 0
			}
		];
		world.enemyBullets = [
			{
				id: 11,
				x: 248,
				y: 200,
				vx: 0,
				vy: 0,
				damage: 1,
				orbitAsteroidId: 10,
				orbitAngle: 0
			}
		];

		step(world, 0);

		expect(world.enemyBullets).toHaveLength(1);
		expect(world.enemyBullets[0].orbitAsteroidId).toBe(10);
		expect(world.enemyBullets[0].orbitAngle).not.toBe(0);
	});

	it('does not despawn golden-asteroid orbit bullets while the asteroid is still entering from above', () => {
		const world = createInitialWorld('8a91d4c2');

		world.enemies = [
			{
				id: 10,
				kind: EnemyKind.GoldenAsteroid,
				x: 200,
				y: -40,
				vx: 0,
				vy: 0,
				hp: 4,
				maxHp: 4,
				points: 640,
				fireCdTicks: 9999,
				lastShotTick: 0
			}
		];
		world.enemyBullets = [
			{
				id: 11,
				x: 248,
				y: -40,
				vx: 0,
				vy: 0,
				damage: 1,
				orbitAsteroidId: 10,
				orbitAngle: 0
			},
			{
				id: 12,
				x: 176,
				y: 1.57,
				vx: 0,
				vy: 0,
				damage: 1,
				orbitAsteroidId: 10,
				orbitAngle: (2 * Math.PI) / 3
			},
			{
				id: 13,
				x: 176,
				y: -81.57,
				vx: 0,
				vy: 0,
				damage: 1,
				orbitAsteroidId: 10,
				orbitAngle: (4 * Math.PI) / 3
			}
		];

		step(world, 0);

		expect(world.enemyBullets).toHaveLength(3);
		expect(world.enemyBullets.every((bullet) => bullet.orbitAsteroidId === 10)).toBe(true);
	});

	it('despawns player bullets after they leave any world edge', () => {
		const world = createInitialWorld('8a91d4c2');

		world.playerBullets = [
			{ id: 1, x: WORLD_W / 2, y: WORLD_H / 2, vx: 0, vy: 0, damage: 1 },
			{ id: 2, x: -BULLET_OFFSCREEN - 1, y: WORLD_H / 2, vx: 0, vy: 0, damage: 1 },
			{ id: 3, x: WORLD_W + BULLET_OFFSCREEN + 1, y: WORLD_H / 2, vx: 0, vy: 0, damage: 1 },
			{ id: 4, x: WORLD_W / 2, y: -BULLET_OFFSCREEN - 1, vx: 0, vy: 0, damage: 1 },
			{ id: 5, x: WORLD_W / 2, y: WORLD_H + BULLET_OFFSCREEN + 1, vx: 0, vy: 0, damage: 1 }
		];

		step(world, 0);

		expect(world.playerBullets.map((bullet) => bullet.id)).toEqual([1]);
	});

	it('makes fighters loop behind the player and then climb back to the top', () => {
		const world = createInitialWorld('8a91d4c2');

		world.score = 120_000;
		world.player.x = 360;
		world.player.y = 1_000;
		world.player.lastShotTick = 10_000;
		world.nextSpawnTick = Number.MAX_SAFE_INTEGER;
		world.nextBossScore = Number.MAX_SAFE_INTEGER;
		world.nextKamikazeTick = Number.MAX_SAFE_INTEGER;
		world.nextRailgunTick = Number.MAX_SAFE_INTEGER;
		world.backgroundTheme = 'boss';
		world.blackHolePhase = 'done';
		world.enemies = [
			{
				id: 1,
				kind: EnemyKind.Fighter,
				x: 120,
				y: world.player.y + 140,
				vx: 0,
				vy: 6,
				hp: 1,
				maxHp: 1,
				points: 80,
				fireCdTicks: 9_999,
				lastShotTick: 0
			}
		];

		let sawReturnFlag = false;
		let sawAscendPhase = false;
		let climbedAbovePlayer = false;
		let resetToDive = false;

		for (let i = 0; i < 600; i++) {
			step(world, 0);
			const fighter = world.enemies.find((enemy) => enemy.id === 1);
			if (!fighter) break;
			sawReturnFlag ||= fighter.fighterReturning === true;
			sawAscendPhase ||= fighter.fighterReturnPhase === 'ascend';
			climbedAbovePlayer ||= fighter.y < world.player.y;
			resetToDive ||= fighter.fighterReturning !== true && fighter.vy > 0;
			if (resetToDive) break;
		}

		expect(sawReturnFlag).toBe(true);
		expect(sawAscendPhase).toBe(true);
		expect(climbedAbovePlayer).toBe(true);
		expect(resetToDive).toBe(true);
	});
});
