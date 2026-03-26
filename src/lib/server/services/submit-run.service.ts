import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { PlayerRepository } from '../repositories/player-repository';
import { RunRepository } from '../repositories/run-repository';
import { RankingRepository } from '../repositories/ranking-repository';
import { hashToken } from '../antiabuse/fingerprint';
import { checkScoreSanity } from '../antiabuse/score-rules';
import { compareClaimToSimulation, validateRun } from '../engine/validator';
import { logRunValidation, summarizeInputs } from '../debug/run-validation-log';
import type { SubmitRunInput } from '../validation/submit-run.schema';
import type { SubmitRunResponse } from '../dto/run.dto';
import { ENGINE_VERSION, type EngineConfig } from '../engine/types';

export async function submitRunService(db: Db, input: SubmitRunInput): Promise<SubmitRunResponse> {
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
			playerId: input.playerId ?? null,
			name: playerInfo.name,
			course: playerInfo.course,
			emailPresent: Boolean(playerInfo.email)
		}
	});

	const run = await RunRepository.findPendingById(db, runId);
	if (!run) throw error(400, 'Invalid runId or already submitted');

	const tokenHash = await hashToken(submitToken);
	if (tokenHash !== run.submit_token_hash) throw error(403, 'Invalid submit token');

	if (run.engine_version !== ENGINE_VERSION) {
		logRunValidation({
			runId,
			event: 'run_submit_rejected',
			engineVersion: run.engine_version,
			claim,
			inputs: summarizeInputs(inputs),
			reason: 'engine_version_mismatch',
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
		{ runId, seed: run.seed, engineVersion: run.engine_version, config },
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

	if (email) {
		const existing = await PlayerRepository.findByEmail(db, email);
		if (existing) {
			playerId = existing.id;
			await PlayerRepository.updateProfile(db, playerId, name, course);
		} else {
			const player = await PlayerRepository.create(db, { name, course, email });
			playerId = player.id;
		}
	} else if (input.playerId) {
		const existing = await PlayerRepository.findById(db, input.playerId);
		if (existing) {
			playerId = existing.id;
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
	await RunRepository.markSubmitted(db, runId, {
		player_id: playerId,
		official_score: officialScore,
		official_duration_ticks: officialFinalTick,
		client_score: clientSummary.score,
		client_duration_ms: clientSummary.durationMs,
		end_reason: endReason,
		final_tick: officialFinalTick,
		final_state_hash: validation.result.hash
	});

	const player = await PlayerRepository.findById(db, playerId);
	if (!player) throw error(500, 'Player not found');

	const newBest = officialScore > player.best_score;
	const finalBest = Math.max(player.best_score, officialScore);
	await PlayerRepository.updateBestScore(db, playerId, finalBest, player.play_count + 1);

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
