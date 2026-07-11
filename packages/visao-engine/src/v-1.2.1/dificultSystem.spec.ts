import { describe, expect, it } from 'vitest';
import { getCommonDifficultyMultiplier, getGhostSpawnChance } from './dificultSystem';

describe('engine v1.2.1 difficulty tuning', () => {
	it('keeps the common score curve flatter between 50k and 100k', () => {
		const m10k = getCommonDifficultyMultiplier(10_000);
		const m50k = getCommonDifficultyMultiplier(50_000);
		const m75k = getCommonDifficultyMultiplier(75_000);
		const m100k = getCommonDifficultyMultiplier(100_000);
		const m120k = getCommonDifficultyMultiplier(120_000);

		expect(m50k).toBeCloseTo(m10k, 6);
		expect(m75k).toBeGreaterThan(m50k);
		expect(m75k).toBeLessThan(8);
		expect(m100k).toBeGreaterThan(m75k);
		expect(m100k).toBeLessThan(12);
		expect(m120k).toBeGreaterThan(m100k);
		expect(m120k).toBeLessThan(17);
	});

	it('ramps ghost chance from low values up to a 50/50 split with fighters', () => {
		const early = getGhostSpawnChance(0);
		const mid = getGhostSpawnChance(50_000);
		const late = getGhostSpawnChance(100_000);
		const veryLate = getGhostSpawnChance(200_000);

		expect(early).toBeCloseTo(0.08, 6);
		expect(mid).toBeGreaterThan(early);
		expect(mid).toBeLessThan(0.25);
		expect(late).toBeCloseTo(0.5, 6);
		expect(veryLate).toBe(0.5);
	});
});
