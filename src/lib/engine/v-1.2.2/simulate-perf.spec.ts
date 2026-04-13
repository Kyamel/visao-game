/**
 * Benchmark: custo de simular uma partida no servidor.
 *
 * Duas medições:
 *
 * 1. Custo por tick com entity accumulation (debugInvincible):
 *    Mostra como o step() fica mais caro conforme inimigos acumulam.
 *    Medimos em janelas fixas de tempo para não travar.
 *
 * 2. Custo real de simulate() com gameplay normal (jogador morre):
 *    Usa a função exata do servidor. Extrapola para 1h.
 */

import { describe, it, expect } from 'vitest';
import { step } from './step';
import { createInitialWorld, snapshotWorld } from './world';
import { EndReason } from './types';
import { TICK_RATE } from './constants';
import { simulate, simulateChunk } from './core';
import { createEngineSession } from './session';
import type { RunContext, WorldState } from './types';

const CF_CPU_LIMIT_MS = 30_000;
const ONE_HOUR_TICKS = 60 * 60 * TICK_RATE; // 216 000

const BASE_CTX: RunContext = {
	runId: 'perf-test',
	seed: '8a91d4c2',
	engineVersion: '1.2.2',
	config: { tickRate: TICK_RATE, worldWidth: 940, worldHeight: 640, playerLives: 3 }
};

function entityCount(world: WorldState): number {
	return (
		world.enemies.length +
		world.playerBullets.length +
		world.enemyBullets.length +
		world.powerUps.length +
		world.railguns.length
	);
}

function measureEndgameChunk(chunkTicks: number, label: string): void {
	const ENDGAME_SCORE = 100_000;
	const WARMUP_TICKS = 30 * TICK_RATE;
	const ROUNDS = 7;

	const world = createInitialWorld(BASE_CTX.seed);
	world.debugInvincible = true;
	world.score = ENDGAME_SCORE;

	for (let i = 0; i < WARMUP_TICKS; i++) {
		step(world, 0);
	}

	const checkpoint = snapshotWorld(world);
	const fromTick = checkpoint.tick;
	const toTick = fromTick + chunkTicks;
	const beforeEntities = entityCount(checkpoint);

	const timings: number[] = [];
	let result = simulateChunk(BASE_CTX, checkpoint, [], toTick, 0);
	for (let i = 0; i < ROUNDS; i++) {
		const t0 = performance.now();
		result = simulateChunk(BASE_CTX, checkpoint, [], toTick, 0);
		timings.push(performance.now() - t0);
	}

	const afterEntities = entityCount(result.checkpoint as WorldState);
	const sortedTimings = [...timings].sort((a, b) => a - b);
	const bestMs = sortedTimings[0];
	const worstMs = sortedTimings[sortedTimings.length - 1];
	const avgMs = timings.reduce((sum, ms) => sum + ms, 0) / timings.length;
	const usPerTick = (bestMs / chunkTicks) * 1000;
	const chunksIn30sCpu = CF_CPU_LIMIT_MS / bestMs;

	const stringifyStart = performance.now();
	const checkpointJson = JSON.stringify(result.checkpoint);
	const stringifyMs = performance.now() - stringifyStart;

	console.log(`\n--- simulateChunk() endgame ${label} ---`);
	console.log(`Score inicial       : ${Math.floor(checkpoint.score).toLocaleString('pt-BR')}`);
	console.log(`Tick inicial        : ${fromTick.toLocaleString('pt-BR')}`);
	console.log(`Ticks do chunk      : ${chunkTicks.toLocaleString('pt-BR')}`);
	console.log(`Entidades antes     : ${beforeEntities.toLocaleString('pt-BR')}`);
	console.log(`Entidades depois    : ${afterEntities.toLocaleString('pt-BR')}`);
	console.log(`Rodadas             : ${ROUNDS}`);
	console.log(`CPU do chunk best   : ${bestMs.toFixed(2)} ms`);
	console.log(`CPU do chunk media  : ${avgMs.toFixed(2)} ms`);
	console.log(`CPU do chunk worst  : ${worstMs.toFixed(2)} ms`);
	console.log(`Media por tick      : ${usPerTick.toFixed(2)} us`);
	console.log(`Chunks em 30s CPU   : ${chunksIn30sCpu.toFixed(1)}`);
	console.log(`Checkpoint JSON     : ${(checkpointJson.length / 1024).toFixed(1)} KiB`);
	console.log(`JSON.stringify      : ${stringifyMs.toFixed(2)} ms`);

	expect(result.finalTick).toBe(toTick);
	expect(result.score).toBeGreaterThanOrEqual(ENDGAME_SCORE);
}

// ─── 1. Custo por tick em janelas de 2s (com acúmulo de entidades) ────────────

describe('simulate perf — custo por tick ao longo do tempo', () => {
	it('mede µs/tick em 5 janelas de 2 segundos cada', { timeout: 60_000 }, () => {
		const world = createInitialWorld(BASE_CTX.seed);
		world.debugInvincible = true;

		const WINDOW_MS = 2_000;
		const WINDOWS = 5;

		console.log('\n--- custo por tick (janelas de 2s) ---');
		console.log(
			`${'Janela'.padEnd(8)} ${'Ticks completados'.padEnd(20)} ${'µs/tick'.padEnd(10)} ${'Equiv. gameplay em CF 30s'}`
		);

		for (let w = 0; w < WINDOWS; w++) {
			const t0 = performance.now();
			let ticks = 0;

			while (performance.now() - t0 < WINDOW_MS) {
				if (world.endReason !== EndReason.Running) break;
				step(world, 0);
				ticks++;
			}

			const elapsed = performance.now() - t0;
			const usPerTick = (elapsed / ticks) * 1000;
			const gameplaySecIn30sCF = (CF_CPU_LIMIT_MS / (usPerTick / 1000) / TICK_RATE).toFixed(1);

			console.log(
				`#${w + 1}`.padEnd(8) +
					`${ticks.toLocaleString()} (tick ${world.tick.toLocaleString()})`.padEnd(20) +
					`${usPerTick.toFixed(2)}`.padEnd(10) +
					`~${gameplaySecIn30sCF}s`
			);

			if (world.endReason !== EndReason.Running) break;
		}

		expect(world.tick).toBeGreaterThan(0);
	});
});

// ─── 2. simulate() com 10 minutos de gameplay (debugInvincible) ──────────────

describe('simulate perf — 10 minutos de partida', () => {
	it('mede o tempo real de simular 10 min e extrapola para 1h', { timeout: 300_000 }, () => {
		const TEN_MIN_TICKS = 10 * 60 * TICK_RATE; // 36 000

		const world = createInitialWorld(BASE_CTX.seed);
		world.debugInvincible = true;

		const t0 = performance.now();

		while (world.endReason === EndReason.Running && world.tick < TEN_MIN_TICKS) {
			step(world, 0);
		}

		const elapsedMs = performance.now() - t0;
		const finalTick = world.tick;
		const usPerTick = (elapsedMs / finalTick) * 1000;
		const projectedMs1h = (usPerTick / 1000) * ONE_HOUR_TICKS;

		console.log('\n--- 10 minutos de partida ---');
		console.log(
			`Ticks simulados   : ${finalTick.toLocaleString()} / ${TEN_MIN_TICKS.toLocaleString()}`
		);
		console.log(`Tempo real        : ${(elapsedMs / 1000).toFixed(2)} s`);
		console.log(`µs/tick (média)   : ${usPerTick.toFixed(2)}`);
		console.log(
			`Projeção 1h (linear extrapolation): ${(projectedMs1h / 1000 / 60).toFixed(1)} min de CPU`
		);
		console.log(
			`CF Workers (30s)  : ${elapsedMs > CF_CPU_LIMIT_MS ? '✗ 10min já excede' : projectedMs1h > CF_CPU_LIMIT_MS ? '✗ 1h excederia' : '✓ ok'}`
		);

		expect(finalTick).toBe(TEN_MIN_TICKS);
	});
});

// ─── 3. simulateChunk() de 10s em score endgame (>100k) ──────────────────────

describe('simulateChunk perf — chunk endgame de 10 segundos', () => {
	it('mede o custo de um chunk de 10s com score acima de 100k', { timeout: 30_000 }, () => {
		measureEndgameChunk(10 * TICK_RATE, '10s');
	});

	it('mede o custo de um chunk de 1s com score acima de 100k', { timeout: 30_000 }, () => {
		measureEndgameChunk(TICK_RATE, '1s');
	});
});

// ─── 4. simulate() real com jogador que morre naturalmente ───────────────────

describe('simulate perf — função exata do servidor', () => {
	it(
		'mede o tempo de simulate() com gameplay real e extrapola para 1h',
		{ timeout: 30_000 },
		() => {
			// Gera input log até o jogador morrer (com botões para sobreviver mais)
			const session = createEngineSession(BASE_CTX);
			const BUTTON_LEFT = 4;
			const BUTTON_RIGHT = 8;

			let buttons = BUTTON_LEFT;
			while (!session.isOver()) {
				// Alterna direções para evitar morrer muito cedo
				if (session.getTick() % 120 === 0) {
					buttons = buttons === BUTTON_LEFT ? BUTTON_RIGHT : BUTTON_LEFT;
				}
				session.step(buttons);
			}

			const naturalFinalTick = session.getTick();
			const inputLog = session.getInputLog();

			// Usa a mesma função que o servidor usa
			const t0 = performance.now();
			const result = simulate(BASE_CTX, inputLog, naturalFinalTick);
			const simulateMs = performance.now() - t0;

			const usPerTick = (simulateMs / naturalFinalTick) * 1000;
			const projectedMsFor1h = (usPerTick / 1000) * ONE_HOUR_TICKS;

			console.log('\n--- simulate() real ---');
			console.log(
				`Final tick (jogo natural) : ${naturalFinalTick.toLocaleString()} (${(naturalFinalTick / TICK_RATE).toFixed(1)}s de gameplay)`
			);
			console.log(`Tempo de simulate()       : ${simulateMs.toFixed(2)} ms`);
			console.log(`Média por tick            : ${usPerTick.toFixed(2)} µs`);
			console.log(`Projeção para 1h (linear) : ${(projectedMsFor1h / 1000).toFixed(1)} s de CPU`);
			console.log(
				`CF Workers Paid (30s)     : ${projectedMsFor1h > CF_CPU_LIMIT_MS ? '✗ EXCEDERIA' : '✓ ok'}`
			);

			expect(result.finalTick).toBe(naturalFinalTick);
		}
	);
});
