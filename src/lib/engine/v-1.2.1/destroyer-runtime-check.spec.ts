import { describe, expect, it } from 'vitest';
import { EnemyKind, EngineEventKind } from '$lib/engine/types';
import {
	DESTROYER_GHOST_KILLS_REQUIRED,
	DESTROYER_HP,
	DESTROYER_PREP_DELAY_TICKS,
	DESTROYER_R,
	DESTROYER_SPAWN_Y
} from './constants';
import { step } from './step';
import { createInitialWorld } from './world';

describe('destroyer runtime check', () => {
	it('uses the v1.2.1 exported constants throughout the summon flow', () => {
		const world = createInitialWorld('8a91d4c2');
		world.ghostKillCount = DESTROYER_GHOST_KILLS_REQUIRED - 1;

		world.enemies.push({
			id: 999,
			kind: EnemyKind.Ghost,
			x: 200,
			y: 200,
			vx: 0,
			vy: 0,
			hp: 1,
			maxHp: 1,
			points: 220,
			fireCdTicks: 9999,
			lastShotTick: 0
		});
		world.playerBullets.push({
			id: 1000,
			x: 200,
			y: 200,
			vx: 0,
			vy: 0,
			damage: 1
		});

		const prepareFrame = step(world, 0);
		expect(prepareFrame.events).toContainEqual({
			kind: EngineEventKind.DestroyerPreparing,
			x: 200,
			y: 200,
			count: DESTROYER_GHOST_KILLS_REQUIRED
		});
		expect(world.pendingDestroyerSpawnTicks).toBe(DESTROYER_PREP_DELAY_TICKS - 1);

		let spawned = false;
		for (let i = 0; i < DESTROYER_PREP_DELAY_TICKS; i++) {
			const frame = step(world, 0);
			if (frame.events.some((event) => event.kind === EngineEventKind.DestroyerSummoned)) {
				expect(frame.events).toContainEqual({
					kind: EngineEventKind.DestroyerSummoned,
					x: world.enemies.find((enemy) => enemy.kind === EnemyKind.Destroyer)?.x ?? 0,
					y: DESTROYER_SPAWN_Y
				});
				spawned = true;
				break;
			}
		}

		const destroyer = world.enemies.find((enemy) => enemy.kind === EnemyKind.Destroyer);
		const destroyerFrame = spawned
			? step(world, 0).enemies.find((enemy) => enemy.kind === EnemyKind.Destroyer)
			: undefined;
		expect(spawned).toBe(true);
		expect(destroyer).toBeTruthy();
		expect(DESTROYER_R).toBe(120);
		expect(destroyer?.hp).toBe(DESTROYER_HP);
		expect(destroyer?.maxHp).toBe(DESTROYER_HP);
		expect(destroyerFrame?.hitRadius).toBe(DESTROYER_R);
	});
});
