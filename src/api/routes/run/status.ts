import { error } from '@sveltejs/kit';
import { defineEndpoint, respond } from '$api/endpoint';
import { runIdParamSchema, submitRunResponseSchema } from '$api/contracts/run';
import { RunRepository } from '$lib/server/repositories/run-repository';
import {
	buildFastValidatedSubmitResponse,
	buildPendingSubmitResponse
} from '$lib/server/services/run-submit-response';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import { RunRejectionReason } from '$lib/types';

export const runStatus = defineEndpoint({
	method: 'GET',
	path: '/api/run/[runId]/status',
	tags: ['Run'],
	summary: 'Poll the validation status of a submitted run',
	request: { params: runIdParamSchema },
	response: { schema: submitRunResponseSchema, description: 'Validated, pending, or rejected.' },
	errors: { 404: 'Run not found.', 409: 'Run rejected.' },

	async handler({ params, event }) {
		const { db } = event.locals;
		const run = await RunRepository.findById(db, params.runId);
		if (!run) throw error(404, 'Run not found');

		if (run.status === 'validated') return buildFastValidatedSubmitResponse(run);
		if (run.status === 'receiving') return buildPendingSubmitResponse(run, 0);

		if (run.status === 'queued' || run.status === 'processing') {
			event.platform?.ctx.waitUntil(processRunValidationService(db, run.id));
			const queueDepth = await RunRepository.countPendingValidation(db);
			return buildPendingSubmitResponse(run, Math.max(queueDepth - 1, 0));
		}

		return respond(409, {
			success: false as const,
			validated: false as const,
			reason: run.validation_error ?? RunRejectionReason.RunRejected
		});
	}
});
