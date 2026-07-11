import { error } from '@sveltejs/kit';
import { EndReason } from 'visao-engine/types';
import { resolveEngineDefinition } from 'visao-engine/registry';
import { fairplayBackedEngine } from '$lib/server/engine/fairplay-backed-engine';
import type { Db } from '$lib/server/db/client';
import { hashToken } from '../antiabuse/fingerprint';
import type { SubmitRunChunkInput } from '../antiabuse/submit-run-chunk.schema';
import type { RunChunkResponse } from '../dto/run.dto';
import { RunRepository } from '../repositories/run-repository';
import { RunRejectionReason } from '$lib/types';
import { isRunChunkWithinTickLimit } from '$lib/run-chunks';

function validateChunkInputs(
	inputs: SubmitRunChunkInput['inputs'],
	fromTick: number,
	toTick: number
): RunRejectionReason | null {
	let prevTick = fromTick - 1;
	for (const frame of inputs) {
		if (frame.tick < fromTick) return RunRejectionReason.InputBeforeChunkStart;
		if (frame.tick > toTick) return RunRejectionReason.InputAfterChunkEnd;
		if (frame.tick <= prevTick) return RunRejectionReason.NonMonotonicTicks;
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
			reason: run.validation_error ?? RunRejectionReason.RunRejected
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
			reason:
				input.chunkIndex < expectedChunkIndex
					? RunRejectionReason.DuplicateChunk
					: RunRejectionReason.OutOfOrderChunk
		};
	}

	const expectedFromTick = latestCheckpoint?.to_tick ?? 0;
	if (input.fromTick !== expectedFromTick) {
		return {
			success: false,
			reason: RunRejectionReason.ChunkGap
		};
	}

	if (!isRunChunkWithinTickLimit(input.fromTick, input.toTick, run.tick_rate)) {
		return {
			success: false,
			reason: RunRejectionReason.ChunkTooLarge
		};
	}

	const inputValidationError = validateChunkInputs(input.inputs, input.fromTick, input.toTick);
	if (inputValidationError) {
		return {
			success: false,
			reason: inputValidationError
		};
	}

	const resolvedEngine = resolveEngineDefinition(run.engine_version);
	// The authoritative simulation runs through the fairplay executable.
	const engine = resolvedEngine ? fairplayBackedEngine(resolvedEngine) : null;
	if (!engine?.simulateChunk) {
		return {
			success: false,
			reason: RunRejectionReason.ChunkResumeNotSupported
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
		await RunRepository.markRejected(db, runId, RunRejectionReason.InvalidChunkSimulation);
		return {
			success: false,
			reason: RunRejectionReason.InvalidChunkSimulation
		};
	}

	if (result.finalTick !== input.toTick) {
		await RunRepository.markRejected(db, runId, RunRejectionReason.ChunkFinalTickMismatch);
		return {
			success: false,
			reason: RunRejectionReason.ChunkFinalTickMismatch
		};
	}

	if (result.reason !== EndReason.Running) {
		await RunRepository.markRejected(db, runId, RunRejectionReason.RunEndedBeforeFinalSubmit);
		return {
			success: false,
			reason: RunRejectionReason.RunEndedBeforeFinalSubmit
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
