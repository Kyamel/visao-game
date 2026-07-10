import { vi } from 'vitest';

export type CapturedEmail = {
	to: string;
	subject: string;
	html: string;
	text: string;
};

/**
 * Intercepts outbound Resend calls and collects them instead of sending.
 *
 * The verification and password-reset tokens only ever leave the server inside
 * an email — the database stores their hashes. Capturing the message is the only
 * way to exercise those flows the way a real user does.
 *
 * Call `vi.unstubAllGlobals()` in `afterEach`.
 */
export function installEmailInbox(): CapturedEmail[] {
	const inbox: CapturedEmail[] = [];
	const realFetch = globalThis.fetch;

	vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
		const url =
			typeof input === 'string'
				? input
				: input instanceof URL
					? input.toString()
					: (input as Request).url;

		if (url.startsWith('https://api.resend.com/')) {
			const payload = JSON.parse(String(init?.body ?? '{}')) as {
				to?: string[];
				subject?: string;
				html?: string;
				text?: string;
			};

			inbox.push({
				to: payload.to?.[0] ?? '',
				subject: payload.subject ?? '',
				html: payload.html ?? '',
				text: payload.text ?? ''
			});

			return Response.json({ id: 'test-email-id' }, { status: 200 });
		}

		return realFetch(input as RequestInfo, init);
	});

	return inbox;
}

/** Pulls the `?token=` value out of the link the email carries. */
export function extractToken(email: CapturedEmail): string {
	const match = email.text.match(/[?&]token=([A-Za-z0-9_-]+)/);
	if (!match) throw new Error(`No token in email: ${email.subject}`);
	return match[1];
}
