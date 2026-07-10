import { defineEndpoint, respond } from '$api/endpoint';
import { runChunkResponseSchema, runIdParamSchema } from '$api/contracts/run';
import { submitRunChunkSchema } from '$lib/server/antiabuse/submit-run-chunk.schema';
import { uploadRunChunkService } from '$lib/server/services/upload-run-chunk.service';

export const uploadRunChunk = defineEndpoint({
	method: 'POST',
	path: '/api/run/[runId]/chunks',
	tags: ['Run'],
	summary: 'Upload one chunk of an in-progress run for incremental validation',
	request: { params: runIdParamSchema, body: submitRunChunkSchema },
	response: { schema: runChunkResponseSchema, description: 'Accepted, or rejected with a reason.' },
	errors: { 403: 'Invalid submit token.', 404: 'Run not found.', 409: 'Chunk rejected.' },
	maxBodyBytes: 512 * 1024,

	async handler({ params, body, event }) {
		const result = await uploadRunChunkService(event.locals.db, params.runId, body);
		// A rejected chunk is a client-recoverable conflict, not a thrown error.
		return result.success ? result : respond(409, result);
	}
});
