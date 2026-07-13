import { sequence } from '@sveltejs/kit/hooks';
import type { Handle } from '@sveltejs/kit';
import { building } from '$app/environment';
import { getTextDirection } from '$lib/paraglide/runtime';
import { paraglideMiddleware } from '$lib/paraglide/server';
import { createDb } from '$lib/server/db';
import { createAuthServiceFor, resolvePlayer } from '$lib/server/auth/resolve-player';
import { getPlatformEnv } from '$lib/server/env';

const handleDb: Handle = async ({ event, resolve }) => {
	if (building || process.env.STANDALONE_BUILD === '1' || event.route.id === '/game') {
		return resolve(event);
	}

	event.locals.db = await createDb(event.platform);

	const platformEnv = await getPlatformEnv(event.platform);
	if (!platformEnv.JWT_SECRET) {
		// Without it nothing can be authenticated; failing loudly beats silently
		// serving every request as anonymous.
		throw new Error('JWT_SECRET is not configured. Set it in .dev.vars or as a Worker secret.');
	}

	const auth = createAuthServiceFor(event.locals.db, platformEnv.JWT_SECRET);

	// `/api` answers 401 and lets the client rotate the token, so only page loads
	// refresh here. Otherwise one expired token would trigger two rotations.
	const isApiRequest = event.url.pathname.startsWith('/api/');
	const resolved = await resolvePlayer(auth, event.cookies, { allowRefresh: !isApiRequest });

	event.locals.player = resolved?.player ?? null;
	event.locals.sessionId = resolved?.sessionId ?? null;

	if (resolved) {
		void auth.touchSession(resolved.sessionId);
	}

	return resolve(event);
};

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.request = request;

		return resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
		});
	});

export const handle: Handle = sequence(handleDb, handleParaglide);
