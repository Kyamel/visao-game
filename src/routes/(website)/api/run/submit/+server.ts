import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { readPlayerIdentity, writePlayerIdentity } from '$lib/server/auth/player-identity';
import { readJsonBodyWithinLimit } from '$lib/server/http/request-guards';
import { submitRunSchema } from '$lib/server/validation/submit-run.schema';
import { submitRunService } from '$lib/server/services/submit-run.service';

export async function POST({ request, locals, cookies, platform, getClientAddress }) {
	try {
		const secret = platform?.env.PLAYER_SESSION_SECRET;
		const body = await readJsonBodyWithinLimit(request, 2 * 1024 * 1024);
		const input = submitRunSchema.parse(body);
		const trustedPlayerId = await readPlayerIdentity(cookies, secret);
		const result = await submitRunService(locals.db, input, trustedPlayerId, {
			ip: getClientAddress()
		});
		if (result.success && result.validated && result.result) {
			await writePlayerIdentity(cookies, result.result.playerId, secret);
		}
		return json(result);
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
