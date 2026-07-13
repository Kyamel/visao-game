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
import { apiContract } from './contract';
import type { Endpoint } from './endpoint';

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
	register,
	login,
	refresh,
	logout,
	getSession: session,
	confirmEmail: confirm,
	resendVerification,
	requestPasswordReset,
	confirmPasswordReset,
	listSessions,
	revokeSession,
	listDevices,
	revokeDevice,

	startRun,
	submitRun,
	uploadRunChunk,
	getRunStatus: runStatus,
	getRunRanks: runRanks,
	getRunReplay: runReplay,

	listLeaderboard,
	getMyRank: myRank,

	getPlayerProfile: playerProfile,
	listPlayerRuns: playerRuns,

	follow,
	unfollow,
	listFollowers: followers,
	listFollowing: following,

	submitError
} as const satisfies Record<keyof typeof apiContract, Endpoint>;

export type Api = typeof api;
