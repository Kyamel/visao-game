import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { readJsonBodyWithinLimit } from '$lib/server/http/request-guards';
import { sendBugReportEmail } from '$lib/server/email/resend';

const bugReportSchema = z.object({
	runId: z.string().max(64),
	status: z.number().int().min(100).max(599),
	responseHeaders: z.record(z.string(), z.string()).default({}),
	payload: z.unknown()
});

export async function POST({ request, platform }) {
	try {
		const body = await readJsonBodyWithinLimit(request, 3 * 1024 * 1024);
		const input = bugReportSchema.parse(body);

		const apiKey = platform?.env.RESEND_API_KEY;
		const from = platform?.env.RESEND_FROM_EMAIL;
		const to = platform?.env.BUG_REPORT_TO_EMAIL;

		const delivery = sendBugReportEmail({
			apiKey,
			from,
			to,
			runId: input.runId,
			status: input.status,
			responseHeaders: input.responseHeaders,
			payload: input.payload
		}).catch((err) => {
			console.error('[bug-report:email-failed]', err);
		});

		if (platform?.ctx) {
			platform.ctx.waitUntil(delivery);
		} else {
			await delivery;
		}

		return json({ received: true });
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
