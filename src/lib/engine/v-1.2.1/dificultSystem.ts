/**
 * dificultSystem.ts — score- and time-based difficulty curve system.
 *
 * Each entity (enemy or power-up) has a curve with a `minScore` threshold:
 *   - below minScore  → entity is locked (returns 0 / false)
 *   - at minScore     → curve starts at 1.0 (baseline)
 *   - above minScore  → multiplier grows according to the curve
 *
 * To add a new enemy or power-up, insert its entry into the corresponding
 * registry constant — no scattered if/else required.
 */

import {
	TICK_RATE,
	GHOST_PROB_BASE,
	GHOST_PROB_M_SCALE,
	GHOST_PROB_MAX
} from './constants';
import { EnemyKind, PowerUpKind } from './types';

// Constantes de dificuldade

// Inimigos comuns
const COMMON_SCORE_SCALE        = 5000;
const COMMON_EXP                = 1.4;
const COMMON_PLATEAU_START      = 10000; // freeze a partir de 10k — fase de apresentação de kamikaze/railgun
const COMMON_PLATEAU_END        = 50000; // retoma escala depois de 50k
const COMMON_POST_PLATEAU_GAIN  = 0.35;  // entre 50k e 100k a curva cresce mais devagar

// Dificuldade global (tempo)
const GLOBAL_TIME_SCALE         = 120;   // denominador — crescimento lento antes de 5 min
const GLOBAL_EXP                = 1.4;
const GLOBAL_FAST_DELAY_SEC     = 300;   // 5 min — inicia fase de aceleração
const GLOBAL_FAST_SCALE         = 30;
const GLOBAL_FAST_EXP           = 1.4;
const GLOBAL_SLOW_GAIN          = 0.25;

// Inimigos especiais (tempo desde unlock)
const SPECIAL_TIME_SCALE        = 60;    // em ~2 min atinge crescimento rápido
const SPECIAL_EXP               = 1.6;

// Score mínimo para cada entidade/power-up
const MIN_SCORE_FIVE_SHOT       = 20000;
const MIN_SCORE_KAMIKAZE        = 12000;
const MIN_SCORE_RAILGUN         = 28000;

// Tipos primitivos de curva

/**
 * Curva em espaço de score.
 * O multiplicador é calculado sobre (score − minScore), portanto:
 *   - retorna 0 se score < minScore  (entidade bloqueada)
 *   - retorna 1 se score === minScore (baseline)
 *   - cresce acima de minScore
 *
 * `plateau` — trecho plano (relativo ao minScore) onde a dificuldade
 * congela para deixar o jogador respirar antes de acelerar de novo.
 */
type ScoreCurve = {
	minScore: number;
	scale: number;
	exp: number;
	plateau?: { relStart: number; relEnd: number; tailGain?: number };
	cap?: number; // multiplicador máximo (opcional)
};

/**
 * Curva em espaço de tempo (segundos desde que minScore foi atingido).
 * O timer começa no momento em que o jogo cruza minScore, NÃO no início.
 * Retorna 1 enquanto o score ainda não atingiu minScore.
 *
 * Suporta fase "slow" + fase "fast" — útil para curvas com dois regimes.
 */
type TimeCurve = {
	minScore: number;
	scale: number;
	exp: number;
	// Fase de aceleração posterior (opcional)
	fastDelaySec?: number;
	fastScale?: number;
	fastExp?: number;
	slowGain?: number;
	cap?: number;
};

// Matemática interna

function applyPlateau(
	x: number,
	plateau?: { relStart: number; relEnd: number; tailGain?: number }
): number {
	if (!plateau) return x;
	const head = Math.min(x, plateau.relStart);
	const tail = Math.max(0, x - plateau.relEnd);
	return head + tail * (plateau.tailGain ?? 1);
}

function evalScoreCurve(score: number, curve: ScoreCurve): number {
	if (score < curve.minScore) return 0;
	const rel = applyPlateau(score - curve.minScore, curve.plateau);
	const m = 1 + Math.pow(rel / curve.scale, curve.exp);
	return curve.cap != null ? Math.min(m, curve.cap) : m;
}

function evalTimeCurve(elapsedSec: number, curve: TimeCurve): number {
	const base = Math.pow(elapsedSec / curve.scale, curve.exp);
	if (
		curve.fastDelaySec == null ||
		curve.fastScale == null ||
		curve.fastExp == null ||
		curve.slowGain == null
	) {
		return 1 + base;
	}
	const slow = curve.slowGain * base;
	const fast = Math.pow(
		Math.max(0, elapsedSec - curve.fastDelaySec) / curve.fastScale,
		curve.fastExp
	);
	return 1 + slow + fast;
}

// Definições de curva

/**
 * Inimigos comuns (Fighters, Asteroids) — baseado em score.
 * Plateau entre 10k–50k dá uma respiro antes da curva acelerar de novo.
 */
const COMMON_ENEMY_CURVE: ScoreCurve = {
	minScore: 0,
	scale: COMMON_SCORE_SCALE,
	exp: COMMON_EXP,
	plateau: {
		relStart: COMMON_PLATEAU_START,
		relEnd: COMMON_PLATEAU_END,
		tailGain: COMMON_POST_PLATEAU_GAIN
	}
};

/**
 * Dificuldade global — cresce com o tempo de jogo.
 * Dois regimes: crescimento lento até ~5 min, aceleração depois.
 */
const GLOBAL_TIME_CURVE: TimeCurve = {
	minScore: 0,
	scale: GLOBAL_TIME_SCALE,
	exp: GLOBAL_EXP,
	fastDelaySec: GLOBAL_FAST_DELAY_SEC,
	fastScale: GLOBAL_FAST_SCALE,
	fastExp: GLOBAL_FAST_EXP,
	slowGain: GLOBAL_SLOW_GAIN
};

/**
 * Curvas por tipo de inimigo especial — time-based, relativas ao momento
 * de unlock. Cada uma tem seu próprio `minScore` (portão) e pode ter
 * parâmetros diferentes para tuning independente.
 */
const SPECIAL_CURVES: Record<string, TimeCurve> = {
	[EnemyKind.Kamikaze]: {
		minScore: MIN_SCORE_KAMIKAZE,
		scale: SPECIAL_TIME_SCALE,
		exp: SPECIAL_EXP
	},
	railgun: {
		minScore: MIN_SCORE_RAILGUN,
		scale: SPECIAL_TIME_SCALE,
		exp: SPECIAL_EXP
	}
};

/**
 * Score mínimo para cada power-up ser elegível para drop.
 * Adicionar um novo power-up bloqueado: basta inserir aqui.
 */
const POWERUP_MIN_SCORE: Record<PowerUpKind, number> = {
	[PowerUpKind.Shield]: 0,
	[PowerUpKind.TripleShot]: 0,
	[PowerUpKind.TripleScore]: 0,
	[PowerUpKind.FiveShot]: MIN_SCORE_FIVE_SHOT,
	[PowerUpKind.SpinShot]: 10000
};

// API pública

/** Multiplicador para inimigos comuns (spawn rate, velocidade, cooldown de tiro). */
export function getCommonDifficultyMultiplier(score: number): number {
	// minScore=0, então nunca retorna 0 — garante baseline 1
	return evalScoreCurve(score, COMMON_ENEMY_CURVE) || 1;
}

/**
 * Chance de um spawn regular virar Ghost em vez de Fighter.
 * Asteroids e Golden Asteroids continuam em ramos separados.
 */
export function getGhostSpawnChance(score: number): number {
	const m = getCommonDifficultyMultiplier(score);
	return Math.min(GHOST_PROB_MAX, GHOST_PROB_BASE + Math.max(0, m - 1) * GHOST_PROB_M_SCALE);
}

/** Multiplicador global baseado em tempo (score passivo, pacing geral). */
export function getGlobalDifficultyMultiplier(elapsedSec: number): number {
	return evalTimeCurve(elapsedSec, GLOBAL_TIME_CURVE);
}

/**
 * Multiplicador para Kamikaze — cresce com o tempo desde o unlock.
 * `startTick` é o tick em que o Kamikaze foi desbloqueado (score cruzou minScore).
 */
export function getKamikazeDifficultyMultiplier(
	startTick: number | null,
	currentTick: number
): number {
	if (startTick == null || currentTick < startTick) return 1;
	const elapsedSec = (currentTick - startTick) / TICK_RATE;
	return evalTimeCurve(elapsedSec, SPECIAL_CURVES[EnemyKind.Kamikaze]);
}

/**
 * Multiplicador para Railgun — cresce com o tempo desde o unlock.
 * `startTick` é o tick em que o Railgun foi desbloqueado (score cruzou minScore).
 */
/**
 * Returns the spawn-rate multiplier for the Railgun enemy.
 * Grows with elapsed time since the railgun was first unlocked.
 * @param startTick - tick at which the railgun was unlocked (score crossed minScore), or null if not yet unlocked.
 * @param currentTick - current simulation tick.
 */
export function getRailgunDifficultyMultiplier(
	startTick: number | null,
	currentTick: number
): number {
	if (startTick == null || currentTick < startTick) return 1;
	const elapsedSec = (currentTick - startTick) / TICK_RATE;
	return evalTimeCurve(elapsedSec, SPECIAL_CURVES['railgun']);
}

/** Returns true if the Kamikaze enemy is unlocked at the given score. */
export function kamikazeUnlocked(score: number): boolean {
	return score >= SPECIAL_CURVES[EnemyKind.Kamikaze].minScore;
}

/** Returns true if the Railgun enemy is unlocked at the given score. */
export function railgunUnlocked(score: number): boolean {
	return score >= SPECIAL_CURVES['railgun'].minScore;
}

/** Returns true if the given power-up type can drop at the given score. */
export function powerUpUnlocked(kind: PowerUpKind, score: number): boolean {
	return score >= POWERUP_MIN_SCORE[kind];
}
