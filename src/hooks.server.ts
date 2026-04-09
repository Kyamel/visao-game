import { sequence } from '@sveltejs/kit/hooks';
import type { Handle } from '@sveltejs/kit';
import { building } from '$app/environment';
import { getTextDirection } from '$lib/paraglide/runtime';
import { paraglideMiddleware } from '$lib/paraglide/server';
import { createDb } from '$lib/server/db';
import { resolveCurrentPlayer } from '$lib/server/auth/current-player';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';
import { clearAuthSessionCookie, hashOpaqueToken, readAuthSessionToken } from '$lib/server/auth/session';

const handleDb: Handle = async ({ event, resolve }) => {
	if (building || process.env.DEPLOY_TARGET === 'standalone') {
		return resolve(event);
	}
	event.locals.db = await createDb(event.platform);

	const currentPlayer = await resolveCurrentPlayer(event.locals.db, event.cookies);
	if (currentPlayer) {
		event.locals.player = currentPlayer.player;
		event.locals.sessionId = currentPlayer.sessionId;
		void AuthSessionRepository.touch(event.locals.db, currentPlayer.sessionId);
	} else {
		event.locals.player = null;
		event.locals.sessionId = null;
		const rawToken = readAuthSessionToken(event.cookies);
		if (rawToken) {
			const tokenHash = await hashOpaqueToken(rawToken);
			await AuthSessionRepository.deleteByTokenHash(event.locals.db, tokenHash);
			clearAuthSessionCookie(event.cookies);
		}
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
