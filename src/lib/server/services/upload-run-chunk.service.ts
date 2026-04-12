import { error } from '@sveltejs/kit';
import { EndReason } from '$lib/engine/types';
import { resolveEngineDefinition } from '$lib/engine/registry';
import type { Db } from '$lib/server/db/client';
import { hashToken } from '../antiabuse/fingerprint';
import type { SubmitRunChunkInput } from '../antiabuse/submit-run-chunk.schema';
import type { RunChunkResponse } from '../dto/run.dto';
import { RunRepository } from '../repositories/run-repository';

function validateChunkInputs(
	inputs: SubmitRunChunkInput['inputs'],
	fromTick: number,
	toTick: number
): string | null {
	let prevTick = fromTick - 1;
	for (const frame of inputs) {
		if (frame.tick < fromTick) return 'input_before_chunk_start';
		if (frame.tick > toTick) return 'input_after_chunk_end';
		if (frame.tick <= prevTick) return 'non_monotonic_ticks';
		prevTick = frame.tick;
	}

	return null;
}

export async function uploadRunChunkService(
	db: Db,
	runId: string,
	input: SubmitRunChunkInput
): Promise<RunChunkResponse> {
	const run = await RunRepository.findById(db, runId);
	if (!run) throw error(404, 'Run not found');
	if (run.status === 'validated') {
		return {
			success: true,
			runId,
			acceptedChunkIndex: run.last_validated_chunk_index ?? input.chunkIndex,
			lastValidatedTick: run.last_validated_tick ?? run.final_tick ?? 0,
			validationStatus: 'validated'
		};
	}
	if (run.status === 'rejected') {
		return {
			success: false,
			reason: run.validation_error ?? 'run_rejected'
		};
	}

	const tokenHash = await hashToken(input.submitToken);
	if (tokenHash !== run.submit_token_hash) throw error(403, 'Invalid submit token');

	const existingChunk = await RunRepository.findCheckpointByChunkIndex(db, runId, input.chunkIndex);
	if (existingChunk) {
		return {
			success: true,
			runId,
			acceptedChunkIndex: existingChunk.chunk_index,
			lastValidatedTick: existingChunk.to_tick,
			validationStatus: 'receiving'
		};
	}

	const latestCheckpoint = await RunRepository.findLatestCheckpoint(db, runId);
	const expectedChunkIndex = (latestCheckpoint?.chunk_index ?? -1) + 1;
	if (input.chunkIndex !== expectedChunkIndex) {
		return {
			success: false,
			reason: input.chunkIndex < expectedChunkIndex ? 'duplicate_chunk' : 'out_of_order_chunk'
		};
	}

	const expectedFromTick = latestCheckpoint?.to_tick ?? 0;
	if (input.fromTick !== expectedFromTick) {
		return {
			success: false,
			reason: 'chunk_gap'
		};
	}

	const inputValidationError = validateChunkInputs(input.inputs, input.fromTick, input.toTick);
	if (inputValidationError) {
		return {
			success: false,
			reason: inputValidationError
		};
	}

	const engine = resolveEngineDefinition(run.engine_version);
	if (!engine?.simulateChunk) {
		return {
			success: false,
			reason: 'chunk_resume_not_supported'
		};
	}

	const checkpoint = latestCheckpoint
		? (JSON.parse(latestCheckpoint.world_snapshot_json) as unknown)
		: null;
	const result = engine.simulateChunk(
		{
			runId,
			seed: run.seed,
			engineVersion: run.engine_version,
			config: JSON.parse(run.config_json)
		},
		checkpoint,
		input.inputs,
		input.toTick,
		input.initialButtons
	);

	if (result.reason === EndReason.Invalid) {
		await RunRepository.markRejected(db, runId, 'invalid_chunk_simulation');
		return {
			success: false,
			reason: 'invalid_chunk_simulation'
		};
	}

	if (result.finalTick !== input.toTick) {
		await RunRepository.markRejected(db, runId, 'chunk_final_tick_mismatch');
		return {
			success: false,
			reason: 'chunk_final_tick_mismatch'
		};
	}

	if (result.reason !== EndReason.Running) {
		await RunRepository.markRejected(db, runId, 'run_ended_before_final_submit');
		return {
			success: false,
			reason: 'run_ended_before_final_submit'
		};
	}

	await RunRepository.saveInputChunk(
		db,
		runId,
		input.inputs,
		input.chunkIndex,
		input.fromTick,
		input.toTick
	);
	await RunRepository.saveCheckpoint(db, {
		run_id: runId,
		chunk_index: input.chunkIndex,
		from_tick: input.fromTick,
		to_tick: input.toTick,
		score: result.score,
		end_reason: result.reason,
		final_state_hash: result.hash,
		world_snapshot_json: JSON.stringify(result.checkpoint)
	});
	await RunRepository.markChunkValidatedProgress(db, runId, input.chunkIndex, result.finalTick);

	return {
		success: true,
		runId,
		acceptedChunkIndex: input.chunkIndex,
		lastValidatedTick: result.finalTick,
		validationStatus: 'receiving'
	};
}
