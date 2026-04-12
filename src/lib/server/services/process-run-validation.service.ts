import type { Db } from '$lib/server/db/client';
import { resolveEngineDefinition } from '$lib/engine/registry';
import { EndReason, type EngineConfig, type RunEndReason } from '$lib/engine/types';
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

	const inputs = await RunRepository.findReplayInputs(db, runId);
	const claim = {
		finalTick: run.final_tick ?? 0,
		score: run.client_score ?? 0,
		durationMs: run.client_duration_ms ?? 0,
		reason: (run.end_reason as RunEndReason | null) ?? EndReason.Death
	} as const;

	const engine = resolveEngineDefinition(run.engine_version);
	if (!engine) {
		await RunRepository.markRejectedIfAwaitingValidation(
			db,
			runId,
			RunRejectionReason.UnsupportedEngineVersion
		);
		return;
	}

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
	const validationStartedAt = performance.now();
	const validation = validateRun(
		buildRunContext(runId, run.seed, config, engine.engineVersion),
		inputs,
		claim.finalTick
	);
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

	const claimMatch = compareClaimToSimulation(
		claim,
		validation.result,
		run.tick_rate || config.tickRate
	);
	if (!claimMatch.ok) {
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim,
			inputs: summarizeInputs(inputs),
			simulation: validation.result,
			reason: claimMatch.reason,
			validationMs
		});
		await RunRepository.markRejectedIfAwaitingValidation(db, runId, claimMatch.reason);
		return;
	}

	const killStats = validation.result.killStats ?? null;
	const finalizedRun = await RunRepository.finalizeValidatedIfPending(db, runId, {
		account_id: run.account_id,
		identity_kind: run.identity_kind as 'anonymous' | 'authenticated',
		leaderboard_name:
			run.leaderboard_name ?? (run.identity_kind === 'authenticated' ? 'Conta' : 'Anonimo'),
		leaderboard_course: run.leaderboard_course ?? 'nenhum',
		official_score: validation.result.score,
		official_duration_ticks: validation.result.finalTick,
		client_score: claim.score,
		client_duration_ms: claim.durationMs,
		end_reason: validation.result.reason,
		final_tick: validation.result.finalTick,
		final_state_hash: validation.result.hash,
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
		simulation: validation.result,
		validationMs,
		player: {
			playerId: finalizedRun.account_id,
			name: finalizedRun.leaderboard_name ?? undefined,
			course: finalizedRun.leaderboard_course ?? undefined,
			emailPresent: finalizedRun.identity_kind === 'authenticated'
		}
	});
}
