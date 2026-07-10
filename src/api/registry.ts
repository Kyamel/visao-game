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
import { submitError } from './routes/bug/submit-error';
import { follow, unfollow } from './routes/follow/follow';
import { followers, following } from './routes/follow/lists';
import { listLeaderboard } from './routes/leaderboard/list';
import { myRank } from './routes/leaderboard/me';
import { playerProfile } from './routes/player/profile';
import { playerRuns } from './routes/player/runs';
import { uploadRunChunk } from './routes/run/chunks';
import { runRanks } from './routes/run/ranks';
import { runReplay } from './routes/run/replay';
import { startRun } from './routes/run/start';
import { runStatus } from './routes/run/status';
import { submitRun } from './routes/run/submit';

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

	'POST /api/run/start': startRun,
	'POST /api/run/submit': submitRun,
	'POST /api/run/[runId]/chunks': uploadRunChunk,
	'GET /api/run/[runId]/status': runStatus,
	'GET /api/run/[runId]/ranks': runRanks,
	'GET /api/run/[runId]/replay': runReplay,

	'GET /api/leaderboard': listLeaderboard,
	'GET /api/leaderboard/me': myRank,

	'GET /api/player/[playerId]': playerProfile,
	'GET /api/player/[playerId]/runs': playerRuns,

	'POST /api/follow': follow,
	'DELETE /api/follow': unfollow,
	'GET /api/followed': followers,
	'GET /api/following': following,

	'POST /api/bug/submit-error': submitError
} as const;

export type Api = typeof api;
