import { swaggerUI } from '@hono/swagger-ui';
import { toErrorResponse } from './errors';
import { authService } from './middleware/auth';
import { createRouter, registerRoutes } from './routes';

function buildApp() {
	const app = createRouter();

	// The catch-all already resolved these for this request (hooks.server.ts).
	app.use('*', async (c, next) => {
		c.set('db', c.env.db);
		c.set('player', c.env.player);
		await next();
	});
	app.use('/api/auth/*', authService);

	app.onError((err, c) => toErrorResponse(err, c));

	const routed = registerRoutes(app);

	// The spec is generated from the same zod schemas the handlers validate with,
	// so it cannot drift from the implementation.
	app.doc('/api/openapi.json', {
		openapi: '3.1.0',
		info: {
			title: 'Visão Júnior Challenge API',
			version: __APP_VERSION__,
			description:
				'Deterministic run validation, leaderboards and accounts. The client is never authoritative over a score.'
		}
	});

	app.get('/api/docs', swaggerUI({ url: '/api/openapi.json' }));

	return routed;
}

export const api = buildApp();

export type { ApiRoutes } from './routes';
export type { ApiEnv, ApiBindings } from './context';
