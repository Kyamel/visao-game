import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { hashIp, hashToken } from '../antiabuse/fingerprint';
import { logRunValidation, summarizeInputs } from '../debug/run-validation-log';
import { RunRepository } from '../repositories/run-repository';
import type { SubmitRunInput } from '../antiabuse/submit-run.schema';
import type { SubmitRunResponse } from '../dto/run.dto';
import type { CurrentPlayer } from '../auth/current-player';
import { buildPendingSubmitResponse, buildValidatedSubmitResponse } from './run-submit-response';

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

	await RunRepository.saveInputChunk(db, runId, inputs);

	const queueDepth = await RunRepository.countPendingValidation(db);
	const queuedRun = await RunRepository.enqueueForValidationIfPending(db, runId, {
		account_id: identity.accountId,
		identity_kind: identity.identityKind,
		leaderboard_name: identity.leaderboardName,
		leaderboard_course: identity.leaderboardCourse,
		client_score: clientSummary.score,
		client_duration_ms: clientSummary.durationMs,
		end_reason: clientSummary.reason,
		final_tick: finalTick,
		input_count: inputs.length
	});

	if (queuedRun) {
		return buildPendingSubmitResponse(queuedRun, queueDepth);
	}

	const existingRun = await RunRepository.findById(db, runId);
	if (!existingRun) throw error(400, 'Invalid runId');

	if (existingRun.status === 'validated') {
		return buildValidatedSubmitResponse(db, existingRun);
	}

	if (existingRun.status === 'queued' || existingRun.status === 'processing') {
		const currentDepth = await RunRepository.countPendingValidation(db);
		return buildPendingSubmitResponse(existingRun, Math.max(currentDepth - 1, 0));
	}

	return {
		success: false,
		validated: false,
		reason: existingRun.validation_error ?? 'run_rejected'
	};
}
