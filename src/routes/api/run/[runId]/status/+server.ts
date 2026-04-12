import { error, json } from '@sveltejs/kit';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import { RunRejectionReason } from '$lib/types';
import {
	buildPendingSubmitResponse,
	buildValidatedSubmitResponse
} from '$lib/server/services/run-submit-response';

export async function GET({ params, locals, platform }) {
	const run = await RunRepository.findById(locals.db, params.runId);
	if (!run) throw error(404, 'Run not found');

	if (run.status === 'validated') {
		return json(await buildValidatedSubmitResponse(locals.db, run));
	}

	if (run.status === 'receiving') {
		return json(buildPendingSubmitResponse(run, 0));
	}

	if (run.status === 'queued' || run.status === 'processing') {
		platform?.ctx.waitUntil(processRunValidationService(locals.db, run.id));
		const queueDepth = await RunRepository.countPendingValidation(locals.db);
		return json(buildPendingSubmitResponse(run, Math.max(queueDepth - 1, 0)));
	}

	return json(
		{
			success: false,
			validated: false,
			reason: run.validation_error ?? RunRejectionReason.RunRejected
		},
		{ status: 409 }
	);
}
