import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { readJsonBodyWithinLimit } from '$lib/server/http/request-guards';
import { createRunSchema } from '$lib/server/antiabuse/create-run.schema';
import { createRunService } from '$lib/server/services/create-run.service';

export async function POST({ request, getClientAddress, locals }) {
	try {
		const body = await readJsonBodyWithinLimit(request, 4 * 1024);
		const input = createRunSchema.parse(body);
		const result = await createRunService(locals.db, input, locals.player, {
			ip: getClientAddress()
		});
		return json(result);
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
