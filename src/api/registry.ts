import { confirm } from './routes/auth/confirm';
import { listDevices, revokeDevice } from './routes/auth/devices';
import { login } from './routes/auth/login';
import { logout } from './routes/auth/logout';
import { confirmPasswordReset, requestPasswordReset } from './routes/auth/password-reset';
import { refresh } from './routes/auth/refresh';
import { register } from './routes/auth/register';
import { session } from './routes/auth/session';
import { listSessions, revokeSession } from './routes/auth/sessions';
import { resendVerification } from './routes/auth/verify-email';
import { listLeaderboard } from './routes/leaderboard/list';

/**
 * Every endpoint, in one place.
 *
 * Importing a module is what registers it, so an endpoint missing from here is
 * missing from the OpenAPI document and from the typed client — it exists for
 * nobody. `registry.spec.ts` also asserts that each one has the `+server.ts`
 * SvelteKit needs to route it, and that no `+server.ts` under `/api` is
 * unaccounted for.
 *
 * The client imports only `type Api` from here. That is erased at build, so the
 * browser never pulls in a line of server code.
 */
export const api = {
	'POST /api/auth/register': register,
	'POST /api/auth/login': login,
	'POST /api/auth/refresh': refresh,
	'POST /api/auth/logout': logout,
	'GET /api/auth/session': session,
	'GET /api/auth/confirm': confirm,
	'POST /api/auth/verify-email': resendVerification,
	'POST /api/auth/password-reset/request': requestPasswordReset,
	'POST /api/auth/password-reset/confirm': confirmPasswordReset,
	'GET /api/auth/sessions': listSessions,
	'DELETE /api/auth/sessions/[sessionId]': revokeSession,
	'GET /api/auth/devices': listDevices,
	'DELETE /api/auth/devices/[deviceId]': revokeDevice,
	'GET /api/leaderboard': listLeaderboard
} as const;

export type Api = typeof api;
