const MAX_DURATION_SECONDS = 7200; // 2 h
const MAX_RUN_AGE_SECONDS = 7200; // 2 h

export type ScoreCheckInput = {
	score: number;
	durationMs: number;
	startedAt: string; // ISO 8601
	engineVersion: string;
};

export type ScoreCheckResult = { ok: true } | { ok: false; reason: string };

export function checkScoreSanity(input: ScoreCheckInput): ScoreCheckResult {
	const durationSeconds = Math.floor(input.durationMs / 1000);

	if (durationSeconds > MAX_DURATION_SECONDS) {
		return { ok: false, reason: 'duration_too_long' };
	}

	const runAgeSeconds = (Date.now() - new Date(input.startedAt).getTime()) / 1000;
	if (runAgeSeconds > MAX_RUN_AGE_SECONDS) {
		return { ok: false, reason: 'run_expired' };
	}

	return { ok: true };
}
