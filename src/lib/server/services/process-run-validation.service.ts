import type { Db } from '$lib/server/db/client';
import { resolveEngineDefinition } from 'visao-engine/registry';
import { fairplayBackedEngine } from '$lib/server/engine/fairplay-backed-engine';
import {
	EndReason,
	type EngineConfig,
	type RunEndReason,
	type SimulationResult
} from 'visao-engine/types';
import { checkScoreSanity } from '../antiabuse/score-rules';
import { compareClaimToSimulation, validateRun } from '../antiabuse/run-validator';
import { RunRejectionReason } from '$lib/types';
import { logRunValidation, summarizeInputs } from '../debug/run-validation-log';
import { AccountKillStatsRepository } from '../repositories/account-kill-stats-repository';
import { RunRepository } from '../repositories/run-repository';

const PROCESSING_STALE_MS = 2 * 60_000;

function buildRunContext(runId: string, seed: string, config: EngineConfig, engineVersion: string) {
	return {
		runId,
		seed,
		engineVersion,
		config
	} as const;
}

export async function processRunValidationService(db: Db, runId: string): Promise<void> {
	const staleBeforeIso = new Date(Date.now() - PROCESSING_STALE_MS).toISOString();
	const run = await RunRepository.claimForValidation(db, runId, staleBeforeIso);
	if (!run) return;

	const [inputs, latestCheckpoint] = await Promise.all([
		RunRepository.findReplayInputs(db, runId),
		RunRepository.findLatestCheckpoint(db, runId)
	]);

	const claim = {
		finalTick: run.final_tick ?? 0,
		score: run.client_score ?? 0,
		durationMs: run.client_duration_ms ?? 0,
		reason: (run.end_reason as RunEndReason | null) ?? EndReason.Death
	} as const;

	const resolvedEngine = resolveEngineDefinition(run.engine_version);
	if (!resolvedEngine) {
		await RunRepository.markRejectedIfAwaitingValidation(
			db,
			runId,
			RunRejectionReason.UnsupportedEngineVersion
		);
		return;
	}
	// The authoritative simulation runs through the fairplay executable.
	const engine = fairplayBackedEngine(resolvedEngine);

	const sanity = checkScoreSanity({
		score: claim.score,
		durationMs: claim.durationMs,
		startedAt: run.started_at,
		engineVersion: run.engine_version
	});
	if (!sanity.ok) {
		await RunRepository.markRejectedIfAwaitingValidation(db, runId, sanity.reason);
		return;
	}

	const config = JSON.parse(run.config_json) as EngineConfig;
	const ctx = buildRunContext(runId, run.seed, config, engine.engineVersion);

	const validationStartedAt = performance.now();
	let simulationResult: SimulationResult;

	if (latestCheckpoint && engine.simulateChunk) {
		// Chunk-based run: resume from the latest pre-validated checkpoint so we
		// only simulate the tail instead of re-running the entire game.
		const tailFromTick = latestCheckpoint.to_tick;
		const tailInputs = inputs.filter((f) => f.tick > tailFromTick);

		let tailInitialButtons = 0;
		for (let i = inputs.length - 1; i >= 0; i--) {
			if (inputs[i].tick <= tailFromTick) {
				tailInitialButtons = inputs[i].buttons;
				break;
			}
		}

		const checkpoint = JSON.parse(latestCheckpoint.world_snapshot_json) as unknown;
		const raw = engine.simulateChunk(
			ctx,
			checkpoint,
			tailInputs,
			claim.finalTick,
			tailInitialButtons
		);

		if (raw.reason === EndReason.Invalid) {
			logRunValidation({
				runId,
				event: 'run_submit_rejected',
				engineVersion: run.engine_version,
				claim,
				inputs: summarizeInputs(inputs),
				reason: RunRejectionReason.InvalidChunkSimulation,
				validationMs: performance.now() - validationStartedAt
			});
			await RunRepository.markRejectedIfAwaitingValidation(
				db,
				runId,
				RunRejectionReason.InvalidChunkSimulation
			);
			return;
		}

		simulationResult = {
			finalTick: raw.finalTick,
			score: raw.score,
			reason: raw.reason === EndReason.Running ? EndReason.Finished : raw.reason,
			hash: raw.hash,
			killStats: raw.killStats
		};
	} else {
		// Full simulation from scratch.
		const validation = validateRun(ctx, inputs, claim.finalTick);
		const validationMs = performance.now() - validationStartedAt;

		if (!validation.valid) {
			logRunValidation({
				runId,
				event: 'run_submit_rejected',
				engineVersion: run.engine_version,
				claim,
				inputs: summarizeInputs(inputs),
				reason: validation.reason,
				validationMs
			});
			await RunRepository.markRejectedIfAwaitingValidation(db, runId, validation.reason);
			return;
		}

		simulationResult = validation.result;
	}

	const validationMs = performance.now() - validationStartedAt;

	const claimMatch = compareClaimToSimulation(
		claim,
		simulationResult,
		run.tick_rate || config.tickRate
	);
	if (!claimMatch.ok) {
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim,
			inputs: summarizeInputs(inputs),
			simulation: simulationResult,
			reason: claimMatch.reason,
			validationMs
		});
		await RunRepository.markRejectedIfAwaitingValidation(db, runId, claimMatch.reason);
		return;
	}

	const killStats = simulationResult.killStats ?? null;
	const finalizedRun = await RunRepository.finalizeValidatedIfPending(db, runId, {
		account_id: run.account_id,
		identity_kind: run.identity_kind as 'anonymous' | 'authenticated',
		leaderboard_name:
			run.leaderboard_name ?? (run.identity_kind === 'authenticated' ? 'Conta' : 'Anonimo'),
		leaderboard_course: run.leaderboard_course ?? 'nenhum',
		official_score: simulationResult.score,
		official_duration_ticks: simulationResult.finalTick,
		client_score: claim.score,
		client_duration_ms: claim.durationMs,
		end_reason: simulationResult.reason,
		final_tick: simulationResult.finalTick,
		final_state_hash: simulationResult.hash,
		input_count: inputs.length,
		kill_stats_json: killStats ? JSON.stringify(killStats) : null
	});

	if (!finalizedRun) return;

	if (finalizedRun.account_id && killStats) {
		await AccountKillStatsRepository.accumulate(db, finalizedRun.account_id, killStats);
	}

	logRunValidation({
		runId,
		event: 'run_submit_validated',
		engineVersion: run.engine_version,
		claim,
		inputs: summarizeInputs(inputs),
		simulation: simulationResult,
		validationMs,
		player: {
			playerId: finalizedRun.account_id,
			name: finalizedRun.leaderboard_name ?? undefined,
			course: finalizedRun.leaderboard_course ?? undefined,
			emailPresent: finalizedRun.identity_kind === 'authenticated'
		}
	});
}
