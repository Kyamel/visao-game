import { redirect } from '@sveltejs/kit';
import { confirmQuerySchema } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor } from '$lib/server/auth/request-context';

export const confirm = defineEndpoint({
	method: 'GET',
	path: '/api/auth/confirm',
	tags: ['Auth'],
	summary: 'Follow the verification link from an email',
	description: 'Redirects to /verify?verified=true|false.',
	request: { query: confirmQuerySchema },

	async handler({ query, event }) {
		const { auth } = await authFor(event);

		// A human clicked this, so a bad token is a page, not a 400.
		try {
			await auth.verifyEmail(query.token);
		} catch {
			redirect(302, '/verify?verified=false');
		}

		redirect(302, '/verify?verified=true');
	}
});
