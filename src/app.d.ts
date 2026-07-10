// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Db } from '$lib/server/db';

declare global {
	/** Injected by the `define` block in vite.config.ts. */
	const __APP_VERSION__: string;

	namespace App {
		interface Platform {
			env: Env & {
				D1: D1Database;
				/** `wrangler secret put JWT_SECRET`; in `.dev.vars` locally. */
				JWT_SECRET: string;
				APP_BASE_URL?: string;
				RESEND_API_KEY?: string;
				RESEND_FROM_EMAIL?: string;
				BUG_REPORT_TO_EMAIL?: string;
			};
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}

		interface Locals {
			db: Db;
			player: import('$lib/server/auth/current-player').CurrentPlayer | null;
			sessionId: string | null;
		}

		// interface Error {}
		// interface PageData {}
		// interface PageState {}
	}
}

export {};
