import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { readJsonBodyWithinLimit } from '$lib/server/http/request-guards';
import { submitRunChunkSchema } from '$lib/server/antiabuse/submit-run-chunk.schema';
import { uploadRunChunkService } from '$lib/server/services/upload-run-chunk.service';

export async function POST({ params, request, locals }) {
	try {
		const body = await readJsonBodyWithinLimit(request, 512 * 1024);
		const input = submitRunChunkSchema.parse(body);
		const result = await uploadRunChunkService(locals.db, params.runId, input);
		if (!result.success) {
			return json(result, { status: 409 });
		}
		return json(result);
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
