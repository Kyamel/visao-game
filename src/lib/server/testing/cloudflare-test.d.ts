import type { D1Migration } from '@cloudflare/vitest-pool-workers';

declare module 'cloudflare:test' {
	interface ProvidedEnv {
		D1: D1Database;
		TEST_MIGRATIONS: D1Migration[];
		APP_BASE_URL?: string;
		RESEND_API_KEY?: string;
		RESEND_FROM_EMAIL?: string;
		BUG_REPORT_TO_EMAIL?: string;
	}
}
