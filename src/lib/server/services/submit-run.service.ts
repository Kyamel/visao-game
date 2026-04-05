import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { resolveEngineDefinition } from '$lib/engine/registry';
import { RankingRepository } from '../repositories/ranking-repository';
import { RunRepository, type Run } from '../repositories/run-repository';
import { hashIp, hashToken } from '../antiabuse/fingerprint';
import { checkScoreSanity } from '../antiabuse/score-rules';
import { compareClaimToSimulation, validateRun } from '../antiabuse/run-validator';
import { logRunValidation, summarizeInputs } from '../debug/run-validation-log';
import type { SubmitRunInput } from '../antiabuse/submit-run.schema';
import type { SubmitRunResponse } from '../dto/run.dto';
import type { EngineDefinition } from '$lib/engine/registry';
import type { EngineConfig } from '$lib/engine/types';
import type { CurrentPlayer } from '../auth/current-player';
import { AccountKillStatsRepository } from '../repositories/account-kill-stats-repository';

const MAX_SUBMITS_PER_MINUTE = 20;

/** Assembles the {@link RunContext} needed to re-simulate a run server-side. */
function buildRunContext(runId: string, seed: string, config: EngineConfig, engine: EngineDefinition) {
	return {
		runId,
		seed,
		engineVersion: engine.engineVersion,
		config
	} as const;
}

/** Builds the HTTP response payload after a run has been validated. */
async function buildSubmitResponse(db: Db, run: Run): Promise<SubmitRunResponse> {
	const arcadeRank = await RankingRepository.getArcadeRankForRun(db, run.id, run.leaderboard_version);

	if (run.identity_kind === 'authenticated' && run.account_id) {
		const rankedRank = await RankingRepository.getRankForPlayer(
			db,
			run.account_id,
			run.leaderboard_version
		);
		const institutionalRank = await RankingRepository.getInstitutionalRankForPlayer(
			db,
			run.account_id,
			run.leaderboard_version
		);
		const rankedEntries = await RankingRepository.getRankedEntries(db, run.leaderboard_version);
		const rankedEntry = rankedEntries.find((entry) => entry.playerId === run.account_id);

		return {
			success: true,
			validated: true,
			result: {
				runId: run.id,
				score: run.official_score ?? 0,
				arcadeRank,
				rankedRank,
				institutionalRank,
				bestRankedScore: rankedEntry?.score ?? null,
				reason: run.end_reason ?? 'death',
				durationTicks: run.final_tick ?? 0,
				verified: rankedEntry?.verified ?? false,
				leaderboardKind: 'authenticated',
				playerId: run.account_id
			}
		};
	}

	return {
		success: true,
		validated: true,
		result: {
			runId: run.id,
			score: run.official_score ?? 0,
			arcadeRank,
			rankedRank: null,
			institutionalRank: null,
			bestRankedScore: null,
			reason: run.end_reason ?? 'death',
			durationTicks: run.final_tick ?? 0,
			verified: false,
			leaderboardKind: 'anonymous',
			playerId: null
		}
	};
}

/**
 * Validates and finalizes a submitted run.
 *
 * Verifies the submit token, re-simulates the input log against the
 * engine version used when the run was created, and persists the
 * official score if everything matches.
 *
 * @throws 400 if the runId is unknown.
 * @throws 403 if the submit token is invalid.
 * @throws 429 if the IP has exceeded the per-minute submit limit.
 */
export async function submitRunService(
	db: Db,
	input: SubmitRunInput,
	player: CurrentPlayer | null,
	meta: { ip: string }
): Promise<SubmitRunResponse> {
	const { runId, submitToken, finalTick, inputs, anonymousProfile, clientSummary } = input;
	const startedAt = performance.now();

	const claim = {
		finalTick,
		score: clientSummary.score,
		durationMs: clientSummary.durationMs,
		reason: clientSummary.reason
	} as const;

	logRunValidation({
		runId,
		event: 'run_submit_received',
		claim,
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

	const engine = resolveEngineDefinition(run.engine_version);
	if (!engine) {
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim,
			inputs: summarizeInputs(inputs),
			reason: 'unsupported_engine_version',
			totalMs: performance.now() - startedAt
		});
		return { success: false, validated: false, reason: 'unsupported_engine_version' };
	}

	const sanity = checkScoreSanity({
		score: clientSummary.score,
		durationMs: clientSummary.durationMs,
		startedAt: run.started_at,
		engineVersion: run.engine_version
	});
	if (!sanity.ok) {
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim,
			inputs: summarizeInputs(inputs),
			reason: sanity.reason,
			totalMs: performance.now() - startedAt
		});
		return { success: false, validated: false, reason: sanity.reason };
	}

	const config = JSON.parse(run.config_json) as EngineConfig;
	const validationStartedAt = performance.now();
	const validation = validateRun(buildRunContext(runId, run.seed, config, engine), inputs, finalTick);
	const validationMs = performance.now() - validationStartedAt;

	if (!validation.valid) {
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim,
			inputs: summarizeInputs(inputs),
			reason: validation.reason,
			validationMs,
			totalMs: performance.now() - startedAt
		});
		return { success: false, validated: false, reason: validation.reason };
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
			validationMs,
			totalMs: performance.now() - startedAt
		});
		return { success: false, validated: false, reason: claimMatch.reason };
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

	await RunRepository.saveInputChunk(db, runId, inputs);
	const killStats = validation.result.killStats ?? null;
	const finalizedRun = await RunRepository.finalizeValidatedIfPending(db, runId, {
		account_id: identity.accountId,
		identity_kind: identity.identityKind,
		leaderboard_name: identity.leaderboardName,
		leaderboard_course: identity.leaderboardCourse,
		official_score: validation.result.score,
		official_duration_ticks: validation.result.finalTick,
		client_score: clientSummary.score,
		client_duration_ms: clientSummary.durationMs,
		end_reason: validation.result.reason,
		final_tick: validation.result.finalTick,
		final_state_hash: validation.result.hash,
		input_count: inputs.length,
		kill_stats_json: killStats ? JSON.stringify(killStats) : null
	});

	if (finalizedRun && identity.accountId && killStats) {
		await AccountKillStatsRepository.accumulate(db, identity.accountId, killStats);
	}

	if (!finalizedRun) {
		const existingRun = await RunRepository.findById(db, runId);
		if (existingRun?.status === 'validated' && existingRun.final_state_hash === validation.result.hash) {
			return buildSubmitResponse(db, existingRun);
		}
		return { success: false, validated: false, reason: 'run_already_finalized' };
	}

	logRunValidation({
		runId,
		event: 'run_submit_validated',
		engineVersion: run.engine_version,
		claim,
		inputs: summarizeInputs(inputs),
		simulation: validation.result,
		validationMs,
		totalMs: performance.now() - startedAt,
		player: {
			playerId: identity.accountId,
			name: identity.leaderboardName,
			course: identity.leaderboardCourse,
			emailPresent: Boolean(player?.email)
		}
	});

	return buildSubmitResponse(db, finalizedRun);
}
