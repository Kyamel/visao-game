// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Db } from '$lib/server/db';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
declare const __APP_VERSION__: string;

declare global {
	namespace App {
		interface Platform {
			env: Env & {
				D1: D1Database;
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
