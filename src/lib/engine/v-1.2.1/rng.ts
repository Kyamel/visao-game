// Mulberry32 — PRNG rápido, simples e com boa qualidade para jogos.
// Estado é um único inteiro de 32 bits → trivialmente serializável.

export type RngState = { s: number };

/** Cria o estado inicial do RNG a partir de um seed em hex (ex: "8a91d4c2") */
export function createRng(hexSeed: string): RngState {
	const s = parseInt(hexSeed, 16) >>> 0;
	return { s: s || 1 }; // garante que seed 0 não trave
}

/** Clona o estado para fazer snapshot sem afetar o original */
export function cloneRng(rng: RngState): RngState {
	return { s: rng.s };
}

/** Retorna um float em [0, 1) e avança o estado */
export function rngFloat(rng: RngState): number {
	rng.s = (rng.s + 0x6d2b79f5) >>> 0;
	let t = rng.s;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
}

/** Retorna um inteiro em [min, max] inclusive */
export function rngInt(rng: RngState, min: number, max: number): number {
	return Math.floor(rngFloat(rng) * (max - min + 1)) + min;
}

/** Retorna true com probabilidade p */
export function rngBool(rng: RngState, p: number): boolean {
	return rngFloat(rng) < p;
}
