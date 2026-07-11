import type { FairplayDeterministicRng, FairplayRngState } from './types';

function seedToUint32(seed: string): number {
	const trimmed = seed.trim();
	const parsed = /^[0-9a-f]+$/i.test(trimmed) ? Number.parseInt(trimmed, 16) : hashSeed(trimmed);
	return parsed >>> 0 || 1;
}

function hashSeed(seed: string): number {
	let hash = 2166136261;

	for (let i = 0; i < seed.length; i++) {
		hash ^= seed.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}

	return hash >>> 0;
}

export class Mulberry32Rng implements FairplayDeterministicRng {
	readonly seed: string;
	#state: number;

	constructor(seed: string, state: FairplayRngState | null = null) {
		this.seed = seed;
		this.#state = state ? state.state >>> 0 : seedToUint32(seed);
	}

	nextFloat(): number {
		this.#state = (this.#state + 0x6d2b79f5) >>> 0;
		let t = this.#state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
	}

	nextInt(min: number, max: number): number {
		if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
			throw new Error(`Invalid RNG integer bounds: ${min}..${max}`);
		}

		return Math.floor(this.nextFloat() * (max - min + 1)) + min;
	}

	chance(probability: number): boolean {
		if (probability <= 0) return false;
		if (probability >= 1) return true;
		return this.nextFloat() < probability;
	}

	snapshot(): FairplayRngState {
		return { algorithm: 'mulberry32', state: this.#state >>> 0 };
	}
}

export function createDeterministicRng(seed: string): FairplayDeterministicRng {
	return new Mulberry32Rng(seed);
}

export function restoreDeterministicRng(
	seed: string,
	state: FairplayRngState
): FairplayDeterministicRng {
	if (state.algorithm !== 'mulberry32') {
		throw new Error(`Unsupported RNG algorithm: ${state.algorithm}`);
	}

	return new Mulberry32Rng(seed, state);
}
