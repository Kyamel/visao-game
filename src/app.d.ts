// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Db } from '$lib/server/db';

declare global {
	namespace App {
		interface Platform {
			env: Env & { D1: D1Database; PLAYER_SESSION_SECRET?: string };
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}

		interface Locals {
			db: Db;
		}

		// interface Error {}
		// interface PageData {}
		// interface PageState {}
	}
}

export {};
