import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import { confirmQuerySchema } from '$api/contracts/auth';
import type { ApiEnv } from '$api/context';

export const confirmRoute = createRoute({
	method: 'get',
	path: '/api/auth/confirm',
	tags: ['Auth'],
	summary: 'Follow the verification link from an email',
	request: { query: confirmQuerySchema },
	responses: {
		302: { description: 'Redirects to /verify?verified=true|false.' }
	}
});

export const confirmHandler: RouteHandler<typeof confirmRoute, ApiEnv> = async (c) => {
	const { token } = c.req.valid('query');

	// A human clicked this, so a bad token is a page, not a 400.
	try {
		await c.var.auth.verifyEmail(token);
		return c.redirect('/verify?verified=true', 302);
	} catch {
		return c.redirect('/verify?verified=false', 302);
	}
};
