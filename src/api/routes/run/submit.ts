import { defineEndpoint } from '$api/endpoint';
import { submitRunResponseSchema } from '$api/contracts/run';
import { submitRunSchema } from '$lib/server/antiabuse/submit-run.schema';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import { submitRunService } from '$lib/server/services/submit-run.service';

export const submitRun = defineEndpoint({
	method: 'POST',
	path: '/api/run/submit',
	tags: ['Run'],
	summary: 'Submit a finished run for authoritative validation',
	request: { body: submitRunSchema },
	response: { schema: submitRunResponseSchema, description: 'Validated, queued, or rejected.' },
	errors: {
		400: 'Invalid input or unknown run.',
		403: 'Invalid submit token.',
		429: 'Too many submissions from this IP.'
	},
	// The input log can be large; this is the only endpoint that needs the room.
	maxBodyBytes: 2 * 1024 * 1024,

	async handler({ body, event }) {
		const result = await submitRunService(event.locals.db, body, event.locals.player, {
			ip: event.getClientAddress()
		});

		// A run that could not be validated inline gets finished in the background.
		if (result.success && result.result.validationStatus !== 'validated') {
			event.platform?.ctx.waitUntil(
				processRunValidationService(event.locals.db, result.result.runId)
			);
		}

		return result;
	}
});
