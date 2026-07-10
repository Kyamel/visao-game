/// <reference types="@cloudflare/vitest-pool-workers/types" />

import type { D1Migration } from '@cloudflare/vitest-pool-workers';

// `cloudflare:test` types `env` as `Cloudflare.Env`, so the bindings the test
// pool injects (see vitest.integration.config.ts) are declared here rather than
// on a `ProvidedEnv` interface — that one was removed in v0.18.
declare global {
	namespace Cloudflare {
		interface Env {
			D1: D1Database;
			TEST_MIGRATIONS: D1Migration[];
			APP_BASE_URL?: string;
			RESEND_API_KEY?: string;
			RESEND_FROM_EMAIL?: string;
			JWT_SECRET: string;
		}
	}
}

export {};
