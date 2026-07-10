import { defineEndpoint } from '$api/endpoint';
import { bugReportResponseSchema, bugReportSchema } from '$api/contracts/run';
import { authFor } from '$lib/server/auth/request-context';
import { sendBugReportEmail } from '$lib/server/email/resend';

export const submitError = defineEndpoint({
	method: 'POST',
	path: '/api/bug/submit-error',
	tags: ['Bug'],
	summary: 'Report a failed request for triage',
	request: { body: bugReportSchema },
	response: { schema: bugReportResponseSchema, description: 'Received.' },
	// Error payloads can be bulky; give them room.
	maxBodyBytes: 3 * 1024 * 1024,

	async handler({ body, event }) {
		const { env } = await authFor(event);

		const delivery = sendBugReportEmail({
			apiKey: env.RESEND_API_KEY,
			from: env.RESEND_FROM_EMAIL,
			to: env.BUG_REPORT_TO_EMAIL,
			runId: body.runId,
			status: body.status,
			responseHeaders: body.responseHeaders,
			payload: body.payload
		}).catch((err) => console.error('[bug-report:email-failed]', err));

		if (event.platform?.ctx) event.platform.ctx.waitUntil(delivery);
		else await delivery;

		return { received: true as const };
	}
});
