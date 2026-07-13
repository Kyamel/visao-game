export const RUN_CHUNK_SECONDS = 10;
export const RUN_CHUNK_GRACE_SECONDS = 1;

export function getRunChunkTargetTickLimit(tickRate: number): number {
	return Math.max(1, Math.ceil(tickRate * RUN_CHUNK_SECONDS));
}

export function getRunChunkTickLimit(tickRate: number): number {
	return Math.max(1, Math.ceil(tickRate * (RUN_CHUNK_SECONDS + RUN_CHUNK_GRACE_SECONDS)));
}

export function isRunChunkWithinTickLimit(
	fromTick: number,
	toTick: number,
	tickRate: number
): boolean {
	return toTick - fromTick <= getRunChunkTickLimit(tickRate);
}
