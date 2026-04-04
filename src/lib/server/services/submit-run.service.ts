import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { resolveEngineDefinition } from '$lib/engine/registry';
import { PlayerRepository } from '../repositories/player-repository';
import { RunRepository } from '../repositories/run-repository';
import { RankingRepository } from '../repositories/ranking-repository';
import { hashIp, hashToken } from '../antiabuse/fingerprint';
import { checkScoreSanity } from '../antiabuse/score-rules';
import { compareClaimToSimulation, validateRun } from '../engine/validator';
import { logRunValidation, summarizeInputs } from '../debug/run-validation-log';
import type { SubmitRunInput } from '../validation/submit-run.schema';
import type { SubmitRunResponse } from '../dto/run.dto';
import type { EngineDefinition } from '$lib/engine/registry';
import type { EngineConfig } from '../engine/types';

const MAX_SUBMITS_PER_MINUTE = 20;

function buildRunContext(runId: string, seed: string, config: EngineConfig, engine: EngineDefinition) {
	return {
		runId,
		seed,
		engineVersion: engine.engineVersion,
		config
	} as const;
}

export async function submitRunService(
	db: Db,
	input: SubmitRunInput,
	trustedPlayerId: string | null,
	meta: { ip: string }
): Promise<SubmitRunResponse> {
	const { runId, submitToken, finalTick, inputs, playerInfo, clientSummary } = input;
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
				playerId: trustedPlayerId,
				name: playerInfo.name,
				course: playerInfo.course,
				emailPresent: Boolean(playerInfo.email)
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
		return { success: false, validated: false };
	}

	const sanity = checkScoreSanity({
		score: clientSummary.score,
		durationMs: clientSummary.durationMs,
		startedAt: run.started_at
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
		return { success: false, validated: false };
	}

	const config = JSON.parse(run.config_json) as EngineConfig;
	const validationStartedAt = performance.now();

	const validation = validateRun(
		buildRunContext(runId, run.seed, config, engine),
		inputs,
		finalTick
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
			validationMs,
			totalMs: performance.now() - startedAt
		});
		return { success: false, validated: false };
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
		return { success: false, validated: false };
	}

	const officialScore = validation.result.score;
	const officialFinalTick = validation.result.finalTick;
	const endReason = validation.result.reason;

	// Resolve jogador — prioridade: email > playerId cookie > criar novo
	const { name, course, email } = playerInfo;
	let playerId: string;
	let previousBestScore = 0;

	if (email) {
		const existing = await PlayerRepository.findByEmail(db, email);
		if (existing) {
			playerId = existing.id;
			previousBestScore = existing.best_score;
			await PlayerRepository.updateProfile(db, playerId, name, course);
		} else {
			const player = await PlayerRepository.create(db, { name, course, email });
			playerId = player.id;
		}
	} else if (trustedPlayerId) {
		const existing = await PlayerRepository.findById(db, trustedPlayerId);
		if (existing) {
			playerId = existing.id;
			previousBestScore = existing.best_score;
			await PlayerRepository.updateProfile(db, playerId, name, course);
		} else {
			const player = await PlayerRepository.create(db, { name, course });
			playerId = player.id;
		}
	} else {
		const player = await PlayerRepository.create(db, { name, course });
		playerId = player.id;
	}

	await RunRepository.saveInputChunk(db, runId, inputs);
	const finalizedRun = await RunRepository.finalizeValidatedIfPending(db, runId, {
		player_id: playerId,
		official_score: officialScore,
		official_duration_ticks: officialFinalTick,
		client_score: clientSummary.score,
		client_duration_ms: clientSummary.durationMs,
		end_reason: endReason,
		final_tick: officialFinalTick,
		final_state_hash: validation.result.hash
	});

	if (!finalizedRun) {
		const existingRun = await RunRepository.findById(db, runId);
		if (
			existingRun?.status === 'validated' &&
			existingRun.final_state_hash === validation.result.hash &&
			existingRun.player_id
		) {
			const player = await PlayerRepository.findById(db, existingRun.player_id);
			if (!player) throw error(500, 'Player not found');
			const rank = (await RankingRepository.countAboveScore(db, player.best_score)) + 1;
			return {
				success: true,
				validated: true,
				result: {
					score: existingRun.official_score ?? officialScore,
					rank,
					bestScore: player.best_score,
					newBest: false,
					reason: existingRun.end_reason ?? endReason,
					durationTicks: existingRun.final_tick ?? officialFinalTick,
					verified: player.email_verified,
					playerId: player.id
				}
			};
		}
		return { success: false, validated: false };
	}

	const player = await PlayerRepository.recordValidatedRun(db, playerId, officialScore);
	if (!player) throw error(500, 'Player not found');

	const newBest = officialScore > previousBestScore;
	const finalBest = player.best_score;

	const rank = (await RankingRepository.countAboveScore(db, finalBest)) + 1;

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
			playerId,
			name,
			course,
			emailPresent: Boolean(email)
		}
	});

	return {
		success: true,
		validated: true,
		result: {
			score: officialScore,
			rank,
			bestScore: finalBest,
			newBest,
			reason: endReason,
			durationTicks: officialFinalTick,
			verified: player.email_verified,
			playerId
		}
	};
}
