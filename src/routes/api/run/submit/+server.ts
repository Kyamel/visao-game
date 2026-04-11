import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { readJsonBodyWithinLimit } from '$lib/server/http/request-guards';
import { submitRunSchema } from '$lib/server/antiabuse/submit-run.schema';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import { submitRunService } from '$lib/server/services/submit-run.service';

export async function POST({ request, locals, getClientAddress, platform }) {
	try {
		const body = await readJsonBodyWithinLimit(request, 2 * 1024 * 1024);
		const input = submitRunSchema.parse(body);
		const result = await submitRunService(locals.db, input, locals.player, {
			ip: getClientAddress()
		});
		if (result.success && result.result.validationStatus !== 'validated') {
			platform?.ctx.waitUntil(processRunValidationService(locals.db, result.result.runId));
		}
		return json(result);
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
