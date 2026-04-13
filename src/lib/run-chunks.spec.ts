import { describe, expect, it } from 'vitest';
import {
	RUN_CHUNK_GRACE_SECONDS,
	RUN_CHUNK_SECONDS,
	getRunChunkTargetTickLimit,
	getRunChunkTickLimit,
	isRunChunkWithinTickLimit
} from './run-chunks';

describe('run chunk constraints', () => {
	it('uses a short Cloudflare-safe chunk window', () => {
		expect(RUN_CHUNK_SECONDS).toBe(10);
		expect(RUN_CHUNK_GRACE_SECONDS).toBe(1);
		expect(getRunChunkTargetTickLimit(60)).toBe(600);
		expect(getRunChunkTickLimit(60)).toBe(660);
	});

	it('rejects chunks longer than the configured tick window', () => {
		expect(isRunChunkWithinTickLimit(0, 660, 60)).toBe(true);
		expect(isRunChunkWithinTickLimit(0, 661, 60)).toBe(false);
	});
});
