import { defineEndpoint } from '$api/endpoint';
import { createRunResponseSchema } from '$api/contracts/run';
import { createRunSchema } from '$lib/server/antiabuse/create-run.schema';
import { createRunService } from '$lib/server/services/create-run.service';

export const startRun = defineEndpoint({
	method: 'POST',
	path: '/api/run/start',
	tags: ['Run'],
	summary: 'Begin a run: get a seed and a submit token',
	request: { body: createRunSchema },
	response: { schema: createRunResponseSchema, description: 'The run configuration.' },
	errors: { 400: 'Invalid input.', 429: 'Too many runs started from this IP.' },
	maxBodyBytes: 4 * 1024,

	async handler({ body, event }) {
		return createRunService(event.locals.db, body, event.locals.player, {
			ip: event.getClientAddress()
		});
	}
});
