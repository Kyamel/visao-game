import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { PlayerRepository } from '../repositories/player-repository';
import { RunRepository } from '../repositories/run-repository';
import { RankingRepository } from '../repositories/ranking-repository';
import { hashToken } from '../antiabuse/fingerprint';
import { checkScoreSanity } from '../antiabuse/score-rules';
import { validateRun } from '../engine/validator';
import type { SubmitRunInput } from '../validation/submit-run.schema';
import type { SubmitRunResponse } from '../dto/run.dto';
import { ENGINE_VERSION } from '../engine/types';

export async function submitRunService(db: Db, input: SubmitRunInput): Promise<SubmitRunResponse> {
	const { runId, submitToken, finalTick, inputs, playerInfo, clientSummary } = input;

	const run = await RunRepository.findPendingById(db, runId);
	if (!run) throw error(400, 'Invalid runId or already submitted');

	const tokenHash = await hashToken(submitToken);
	if (tokenHash !== run.submit_token_hash) throw error(403, 'Invalid submit token');

	const sanity = checkScoreSanity({
		score: clientSummary.score,
		durationMs: clientSummary.durationMs,
		startedAt: run.started_at
	});
	if (!sanity.ok) return { success: false, validated: false };

	// Reexecuta a engine — stub por enquanto, sera a fonte oficial quando implementada
	const validation = validateRun(
		{ runId, seed: run.seed, engineVersion: ENGINE_VERSION, config: JSON.parse(run.config_json) },
		inputs,
		finalTick
	);
	if (!validation.valid) return { success: false, validated: false };

	// Score oficial vem da engine; enquanto for stub, usa o score do cliente
	const officialScore = validation.result.score || clientSummary.score;
	const endReason = validation.result.reason || clientSummary.reason;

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
		official_duration_ticks: finalTick,
		client_score: clientSummary.score,
		client_duration_ms: clientSummary.durationMs,
		end_reason: endReason,
		final_tick: finalTick,
		final_state_hash: validation.result.hash
	});

	const player = await PlayerRepository.findById(db, playerId);
	if (!player) throw error(500, 'Player not found');

	const newBest = officialScore > player.best_score;
	const finalBest = Math.max(player.best_score, officialScore);
	await PlayerRepository.updateBestScore(db, playerId, finalBest, player.play_count + 1);

	const rank = (await RankingRepository.countAboveScore(db, finalBest)) + 1;

	return {
		success: true,
		validated: true,
		result: {
			score: officialScore,
			rank,
			bestScore: finalBest,
			newBest,
			reason: endReason,
			durationTicks: finalTick,
			verified: player.email_verified,
			playerId
		}
	};
}
