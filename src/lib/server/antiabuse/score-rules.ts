const MAX_POINTS_PER_SECOND = 500;
const MAX_GHOST_BONUS = 20_000; // até 2 ghosts acumulados × 10k (nunca chega a 3 pois spawna Destroyer)
const MAX_DURATION_SECONDS = 1800; // 30 min
const MAX_RUN_AGE_SECONDS = 7200; // 2 h

export type ScoreCheckInput = {
	score: number;
	durationMs: number;
	startedAt: string; // ISO 8601
};

export type ScoreCheckResult = { ok: true } | { ok: false; reason: string };

export function checkScoreSanity(input: ScoreCheckInput): ScoreCheckResult {
	const durationSeconds = Math.floor(input.durationMs / 1000);

	if (input.score > durationSeconds * MAX_POINTS_PER_SECOND + MAX_GHOST_BONUS) {
		return { ok: false, reason: 'score_too_high' };
	}

	if (durationSeconds > MAX_DURATION_SECONDS) {
		return { ok: false, reason: 'duration_too_long' };
	}

	const runAgeSeconds = (Date.now() - new Date(input.startedAt).getTime()) / 1000;
	if (runAgeSeconds > MAX_RUN_AGE_SECONDS) {
		return { ok: false, reason: 'run_expired' };
	}

	return { ok: true };
}
