import { describe, expect, it, vi } from 'vitest';
import { checkScoreSanity } from './score-rules';

describe('score sanity rules', () => {
	it('accepts runs that stay within the two-hour limit', () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-04-05T18:59:06.000Z'));

		const result = checkScoreSanity({
			score: 725_000,
			durationMs: 7_200_000,
			startedAt: '2026-04-05T18:57:35.000Z',
			engineVersion: '1.2.0'
		});

		expect(result).toEqual({ ok: true });
	});

	it('rejects runs longer than the two-hour limit', () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-04-05T18:59:06.000Z'));

		const result = checkScoreSanity({
			score: 999_999,
			durationMs: 7_201_000,
			startedAt: '2026-04-05T18:57:35.000Z',
			engineVersion: '1.2.0'
		});

		expect(result).toEqual({ ok: false, reason: 'duration_too_long' });
	});

	it('rejects stale runs even if their duration is valid', () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-04-05T20:59:07.000Z'));

		const result = checkScoreSanity({
			score: 500_000,
			durationMs: 30_000,
			startedAt: '2026-04-05T18:57:35.000Z',
			engineVersion: '1.2.0'
		});

		expect(result).toEqual({ ok: false, reason: 'run_expired' });
	});
});
