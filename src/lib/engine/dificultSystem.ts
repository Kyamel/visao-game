import {
	COMMON_DIFFICULTY_EXP,
	COMMON_DIFFICULTY_SCORE_SCALE,
	COMMON_PLATEAU_SCORE_END,
	COMMON_PLATEAU_SCORE_START,
	FIVE_SHOT_MIN_SCORE,
	GLOBAL_DIFFICULTY_EXP,
	GLOBAL_DIFFICULTY_FAST_DELAY_SEC,
	GLOBAL_DIFFICULTY_FAST_EXP,
	GLOBAL_DIFFICULTY_FAST_SCALE,
	GLOBAL_DIFFICULTY_SLOW_GAIN,
	GLOBAL_DIFFICULTY_TIME_SCALE,
	SPECIAL_DIFFICULTY_EXP,
	SPECIAL_DIFFICULTY_TIME_SCALE,
	TICK_RATE
} from './constants';

type PlateauConfig = {
	start: number;
	end: number;
};

type ScoreCurveConfig = {
	scale: number;
	exp: number;
	plateau?: PlateauConfig;
};

type TimeCurveConfig = {
	scale: number;
	exp: number;
	delaySec?: number;
	slowGain?: number;
	fastScale?: number;
	fastExp?: number;
};

const COMMON_CURVE: ScoreCurveConfig = {
	scale: COMMON_DIFFICULTY_SCORE_SCALE,
	exp: COMMON_DIFFICULTY_EXP,
	plateau: {
		start: COMMON_PLATEAU_SCORE_START,
		end: COMMON_PLATEAU_SCORE_END
	}
};

const GLOBAL_CURVE: TimeCurveConfig = {
	scale: GLOBAL_DIFFICULTY_TIME_SCALE,
	exp: GLOBAL_DIFFICULTY_EXP,
	delaySec: GLOBAL_DIFFICULTY_FAST_DELAY_SEC,
	slowGain: GLOBAL_DIFFICULTY_SLOW_GAIN,
	fastScale: GLOBAL_DIFFICULTY_FAST_SCALE,
	fastExp: GLOBAL_DIFFICULTY_FAST_EXP
};

const SPECIAL_CURVE: TimeCurveConfig = {
	scale: SPECIAL_DIFFICULTY_TIME_SCALE,
	exp: SPECIAL_DIFFICULTY_EXP
};

function applyPlateau(score: number, plateau?: PlateauConfig): number {
	if (!plateau) return score;
	const head = Math.min(score, plateau.start);
	const tail = Math.max(0, score - plateau.end);
	return head + tail;
}

function scoreCurve(score: number, cfg: ScoreCurveConfig): number {
	const effectiveScore = applyPlateau(score, cfg.plateau);
	return 1 + Math.pow(effectiveScore / cfg.scale, cfg.exp);
}

function timeCurve(elapsedSec: number, cfg: TimeCurveConfig): number {
	const base = Math.pow(elapsedSec / cfg.scale, cfg.exp);
	if (cfg.delaySec == null || cfg.fastScale == null || cfg.fastExp == null || cfg.slowGain == null) {
		return 1 + base;
	}

	const slow = cfg.slowGain * base;
	const fast = Math.pow(Math.max(0, elapsedSec - cfg.delaySec) / cfg.fastScale, cfg.fastExp);
	return 1 + slow + fast;
}

export function getGlobalDifficultyMultiplier(elapsedSec: number): number {
	return timeCurve(elapsedSec, GLOBAL_CURVE);
}

export function getCommonDifficultyMultiplier(score: number): number {
	return scoreCurve(score, COMMON_CURVE);
}

export function getSpecialDifficultyMultiplier(
	startTick: number | null,
	currentTick: number
): number {
	if (startTick == null || currentTick < startTick) return 1;
	const elapsedSec = (currentTick - startTick) / TICK_RATE;
	return timeCurve(elapsedSec, SPECIAL_CURVE);
}

export function allowFiveShot(score: number): boolean {
	return score >= FIVE_SHOT_MIN_SCORE;
}
