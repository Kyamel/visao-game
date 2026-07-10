import type { AuthService } from '$api/auth/service';
import type { CurrentPlayer } from '$lib/server/auth/current-player';
import type { VisaoProfile } from '$lib/server/auth/d1-auth-store';
import type { Db } from '$lib/server/db/client';

/**
 * What the SvelteKit catch-all hands to `api.fetch()` as Hono's `Env`.
 *
 * The database and the current player are passed in rather than resolved here,
 * because `hooks.server.ts` already resolved them for this request and the SSR
 * pages need them too. Once every route lives under Hono (phase 1c), this
 * becomes a real DI middleware and the hook stops resolving for `/api`.
 *
 * `waitUntil` is a function instead of an `ExecutionContext` because
 * `event.platform` is undefined under `vite dev`.
 */
export type ApiBindings = {
	db: Db;
	player: CurrentPlayer | null;
	clientIp: string;
	env: Partial<App.Platform['env']>;
	waitUntil: (promise: Promise<unknown>) => void;
};

export type ApiEnv = {
	Bindings: ApiBindings;
	Variables: {
		db: Db;
		player: CurrentPlayer | null;
		auth: AuthService<VisaoProfile>;
	};
};
