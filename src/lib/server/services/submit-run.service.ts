import { error } from '@sveltejs/kit';
import { resolveEngineDefinition } from 'visao-engine/registry';
import { fairplayBackedEngine } from '$lib/server/engine/fairplay-backed-engine';
import type { Db } from '$lib/server/db/client';
import { hashIp, hashToken } from '../antiabuse/fingerprint';
import { validateChunkSubmit } from '../antiabuse/run-chunk-validator';
import { compareClaimToSimulation } from '../antiabuse/run-validator';
import { checkScoreSanity } from '../antiabuse/score-rules';
import { RunRejectionReason } from '$lib/types';
import { logRunValidation, summarizeInputs } from '../debug/run-validation-log';
import { RunRepository } from '../repositories/run-repository';
import type { SubmitRunInput } from '../antiabuse/submit-run.schema';
import type { SubmitRunResponse } from '../dto/run.dto';
import type { CurrentPlayer } from '../auth/current-player';
import {
	buildPendingSubmitResponse,
	buildFastValidatedSubmitResponse
} from './run-submit-response';

const MAX_SUBMITS_PER_MINUTE = 20;

export async function submitRunService(
	db: Db,
	input: SubmitRunInput,
	player: CurrentPlayer | null,
	meta: { ip: string }
): Promise<SubmitRunResponse> {
	const { runId, submitToken, finalTick, inputs, anonymousProfile, clientSummary } = input;

	logRunValidation({
		runId,
		event: 'run_submit_received',
		claim: {
			finalTick,
			score: clientSummary.score,
			durationMs: clientSummary.durationMs,
			reason: clientSummary.reason
		},
		inputs: summarizeInputs(inputs),
		player: {
			playerId: player?.id ?? null,
			name: player?.username ?? anonymousProfile?.name,
			course: player?.course ?? anonymousProfile?.course,
			emailPresent: Boolean(player?.email)
		}
	});

	const run = await RunRepository.findById(db, runId);
	if (!run) throw error(400, 'Invalid runId');

	const tokenHash = await hashToken(submitToken);
	if (tokenHash !== run.submit_token_hash) throw error(403, 'Invalid submit token');

	if (!run.submitted_at) {
		const ipHash = await hashIp(meta.ip);
		const recentSubmits = await RunRepository.countRecentSubmissionsByIpHash(
			db,
			ipHash,
			new Date(Date.now() - 60_000).toISOString()
		);

		if (recentSubmits >= MAX_SUBMITS_PER_MINUTE) {
			throw error(429, 'Too many runs submitted. Please wait a bit.');
		}
	}

	const identity =
		player != null
			? {
					accountId: player.id,
					identityKind: 'authenticated' as const,
					leaderboardName: player.username,
					leaderboardCourse: player.course
				}
			: anonymousProfile
				? {
						accountId: null,
						identityKind: 'anonymous' as const,
						leaderboardName: anonymousProfile.name.trim(),
						leaderboardCourse: anonymousProfile.course || 'nenhum'
					}
				: null;

	if (!identity || !identity.leaderboardName) {
		throw error(400, 'Anonymous runs require a display name.');
	}

	if (run.status === 'validated') {
		return buildFastValidatedSubmitResponse(run);
	}

	if (run.status === 'queued' || run.status === 'processing') {
		const currentDepth = await RunRepository.countPendingValidation(db);
		return buildPendingSubmitResponse(run, Math.max(currentDepth - 1, 0));
	}

	if (run.status === 'rejected') {
		return {
			success: false,
			validated: false,
			reason: run.validation_error ?? RunRejectionReason.RunRejected
		};
	}

	const sanity = checkScoreSanity({
		score: clientSummary.score,
		durationMs: clientSummary.durationMs,
		startedAt: run.started_at,
		engineVersion: run.engine_version
	});
	if (!sanity.ok) {
		await RunRepository.markRejected(db, runId, sanity.reason);
		return {
			success: false,
			validated: false,
			reason: sanity.reason
		};
	}

	const resolvedEngine = resolveEngineDefinition(run.engine_version);
	if (!resolvedEngine) {
		await RunRepository.markRejected(db, runId, RunRejectionReason.UnsupportedEngineVersion);
		return {
			success: false,
			validated: false,
			reason: RunRejectionReason.UnsupportedEngineVersion
		};
	}
	// The authoritative simulation runs through the fairplay executable.
	const engine = fairplayBackedEngine(resolvedEngine);

	const ctx = {
		runId,
		seed: run.seed,
		engineVersion: run.engine_version,
		config: JSON.parse(run.config_json)
	} as const;

	const [latestCheckpoint, storedInputCount] = await Promise.all([
		RunRepository.findLatestCheckpoint(db, runId),
		RunRepository.countStoredInputFrames(db, runId)
	]);

	const chunkIndex = (latestCheckpoint?.chunk_index ?? -1) + 1;
	const fromTick = latestCheckpoint?.to_tick ?? 0;

	// If the tail is too large to simulate synchronously without exceeding
	// Cloudflare Worker CPU limits, persist the tail and queue for background.
	const SYNC_TAIL_TICK_LIMIT = 900; // 15 s @ 60 tps
	const tailTickSpan = finalTick - fromTick;
	if (tailTickSpan > SYNC_TAIL_TICK_LIMIT) {
		const tailInputs = inputs.slice(storedInputCount);
		if (tailInputs.length > 0) {
			await RunRepository.saveInputChunk(db, runId, tailInputs, chunkIndex, fromTick, finalTick);
		}
		const queuedRun = await RunRepository.enqueueForValidationIfPending(db, runId, {
			account_id: identity.accountId,
			identity_kind: identity.identityKind,
			leaderboard_name: identity.leaderboardName,
			leaderboard_course: identity.leaderboardCourse ?? 'nenhum',
			client_score: clientSummary.score,
			client_duration_ms: clientSummary.durationMs,
			end_reason: clientSummary.reason,
			final_tick: finalTick,
			input_count: inputs.length
		});
		const currentDepth = await RunRepository.countPendingValidation(db);
		return buildPendingSubmitResponse(queuedRun ?? run, Math.max(currentDepth - 1, 0));
	}

	const validation = validateChunkSubmit(
		engine,
		ctx,
		inputs,
		storedInputCount,
		latestCheckpoint,
		finalTick
	);
	if (!validation.valid) {
		await RunRepository.markRejected(db, runId, validation.reason);
		return { success: false, validated: false, reason: validation.reason };
	}

	const result = validation.result;
	const { tailInputs } = result;

	const claimMatch = compareClaimToSimulation(
		{
			finalTick,
			score: clientSummary.score,
			durationMs: clientSummary.durationMs,
			reason: clientSummary.reason
		},
		result,
		run.tick_rate || ctx.config.tickRate
	);
	if (!claimMatch.ok) {
		await RunRepository.markRejected(db, runId, claimMatch.reason);
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim: {
				finalTick,
				score: clientSummary.score,
				durationMs: clientSummary.durationMs,
				reason: clientSummary.reason
			},
			inputs: summarizeInputs(inputs),
			simulation: result,
			reason: claimMatch.reason
		});
		return {
			success: false,
			validated: false,
			reason: claimMatch.reason
		};
	}

	if (tailInputs.length > 0) {
		await RunRepository.saveInputChunk(db, runId, tailInputs, chunkIndex, fromTick, finalTick);
	}

	if (result.checkpoint) {
		await RunRepository.saveCheckpoint(db, {
			run_id: runId,
			chunk_index: chunkIndex,
			from_tick: fromTick,
			to_tick: result.finalTick,
			score: result.score,
			end_reason: result.reason,
			final_state_hash: result.hash,
			world_snapshot_json: JSON.stringify(result.checkpoint)
		});
		await RunRepository.markChunkValidatedProgress(db, runId, chunkIndex, result.finalTick);
	}

	const finalizedRun = await RunRepository.finalizeValidated(db, runId, {
		account_id: identity.accountId,
		identity_kind: identity.identityKind,
		leaderboard_name: identity.leaderboardName,
		leaderboard_course: identity.leaderboardCourse,
		official_score: result.score,
		official_duration_ticks: result.finalTick,
		client_score: clientSummary.score,
		client_duration_ms: clientSummary.durationMs,
		end_reason: result.reason,
		final_tick: result.finalTick,
		final_state_hash: result.hash,
		input_count: inputs.length,
		kill_stats_json: result.killStats ? JSON.stringify(result.killStats) : null
	});

	if (!finalizedRun) {
		return {
			success: false,
			validated: false,
			reason: RunRejectionReason.RunFinalizeFailed
		};
	}

	logRunValidation({
		runId,
		event: 'run_submit_validated',
		engineVersion: run.engine_version,
		claim: {
			finalTick,
			score: clientSummary.score,
			durationMs: clientSummary.durationMs,
			reason: clientSummary.reason
		},
		inputs: summarizeInputs(inputs),
		simulation: result,
		player: {
			playerId: finalizedRun.account_id,
			name: finalizedRun.leaderboard_name ?? undefined,
			course: finalizedRun.leaderboard_course ?? undefined,
			emailPresent: finalizedRun.identity_kind === 'authenticated'
		}
	});

	return buildFastValidatedSubmitResponse(finalizedRun);
}
