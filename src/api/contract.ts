export const apiContract = {
	register: { method: 'POST', path: '/api/auth/register' },
	login: { method: 'POST', path: '/api/auth/login' },
	refresh: { method: 'POST', path: '/api/auth/refresh' },
	logout: { method: 'POST', path: '/api/auth/logout' },
	getSession: { method: 'GET', path: '/api/auth/session' },
	confirmEmail: { method: 'GET', path: '/api/auth/confirm' },
	resendVerification: { method: 'POST', path: '/api/auth/verify-email' },
	requestPasswordReset: { method: 'POST', path: '/api/auth/password-reset/request' },
	confirmPasswordReset: { method: 'POST', path: '/api/auth/password-reset/confirm' },
	listSessions: { method: 'GET', path: '/api/auth/sessions' },
	revokeSession: { method: 'DELETE', path: '/api/auth/sessions/[sessionId]' },
	listDevices: { method: 'GET', path: '/api/auth/devices' },
	revokeDevice: { method: 'DELETE', path: '/api/auth/devices/[deviceId]' },

	startRun: { method: 'POST', path: '/api/run/start' },
	submitRun: { method: 'POST', path: '/api/run/submit' },
	uploadRunChunk: { method: 'POST', path: '/api/run/[runId]/chunks' },
	getRunStatus: { method: 'GET', path: '/api/run/[runId]/status' },
	getRunRanks: { method: 'GET', path: '/api/run/[runId]/ranks' },
	getRunReplay: { method: 'GET', path: '/api/run/[runId]/replay' },

	listLeaderboard: { method: 'GET', path: '/api/leaderboard' },
	getMyRank: { method: 'GET', path: '/api/leaderboard/me' },

	getPlayerProfile: { method: 'GET', path: '/api/player/[playerId]' },
	listPlayerRuns: { method: 'GET', path: '/api/player/[playerId]/runs' },

	follow: { method: 'POST', path: '/api/follow' },
	unfollow: { method: 'DELETE', path: '/api/follow' },
	listFollowers: { method: 'GET', path: '/api/followed' },
	listFollowing: { method: 'GET', path: '/api/following' },

	submitError: { method: 'POST', path: '/api/bug/submit-error' }
} as const;
