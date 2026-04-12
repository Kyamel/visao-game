/**
 * run-chunk-validator.ts — validates the final submission of a chunk-based run.
 *
 * Mirrors the structure of run-validator.ts but handles the two-phase flow:
 * - Full run (no pre-validated chunks): delegates to engine.simulate()
 * - Chunk-based run: simulates only the tail via engine.simulateChunk()
 *
 * Also centralises guards that apply specifically to this submission path
 * (no_inputs, missing_prevalidated_inputs, chunk_resume_not_supported).
 */

import { EndReason } from '$lib/engine/types';
import type { InputFrame, KillStats, RunContext, SimulationReason } from '$lib/engine/types';
import type { EngineDefinition } from '$lib/engine/registry';
import type { RunValidationCheckpoint } from '../repositories/run-repository';
import { RunRejectionReason } from '$lib/types';

export type ChunkSubmitResult = {
	finalTick: number;
	score: number;
	reason: SimulationReason;
	hash: string;
	killStats?: KillStats;
	/** null for full-run submissions, set for chunk-based tail simulations. */
	checkpoint: unknown | null;
	/** Inputs that were not yet persisted and must be saved after validation. */
	tailInputs: InputFrame[];
};

export type ChunkSubmitOutcome =
	| { valid: true; result: ChunkSubmitResult }
	| { valid: false; reason: RunRejectionReason };

/**
 * Validates and simulates the final submission of a run.
 *
 * @param engine           - resolved engine for the run's version.
 * @param ctx              - run context (seed, engineVersion, config).
 * @param inputs           - full client input log (pre-validated chunks + tail).
 * @param storedInputCount - number of inputs already persisted via chunks.
 * @param latestCheckpoint - last persisted checkpoint, or null if no chunks.
 * @param finalTick        - tick at which the client reported the run ended.
 */
export function validateChunkSubmit(
	engine: EngineDefinition,
	ctx: RunContext,
	inputs: InputFrame[],
	storedInputCount: number,
	latestCheckpoint: RunValidationCheckpoint | null,
	finalTick: number
): ChunkSubmitOutcome {
	if (inputs.length === 0) {
		return { valid: false, reason: RunRejectionReason.NoInputs };
	}

	if (storedInputCount > inputs.length) {
		return { valid: false, reason: RunRejectionReason.MissingPrevalidatedInputs };
	}

	const tailInputs = inputs.slice(storedInputCount);
	const tailInitialButtons =
		storedInputCount > 0 ? (inputs[storedInputCount - 1]?.buttons ?? 0) : 0;

	if (latestCheckpoint != null) {
		if (!engine.simulateChunk) {
			return { valid: false, reason: RunRejectionReason.ChunkResumeNotSupported };
		}

		const checkpoint = JSON.parse(latestCheckpoint.world_snapshot_json) as unknown;
		const raw = engine.simulateChunk(ctx, checkpoint, tailInputs, finalTick, tailInitialButtons);

		return {
			valid: true,
			result: {
				finalTick: raw.finalTick,
				score: raw.score,
				reason: (
					raw.reason === EndReason.Running ? EndReason.Finished : raw.reason
				) as SimulationReason,
				hash: raw.hash,
				killStats: raw.killStats,
				checkpoint: raw.checkpoint,
				tailInputs
			}
		};
	}

	const raw = engine.simulate(ctx, inputs, finalTick);
	return {
		valid: true,
		result: {
			...raw,
			checkpoint: null,
			tailInputs
		}
	};
}
