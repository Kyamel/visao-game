import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineProject } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-pool-workers';

const root = path.dirname(fileURLToPath(import.meta.url));

// Same splitter Wrangler uses for `d1 migrations apply`, so the schema under
// test is byte-for-byte the one that ships. Reads only `*.sql`, ignores `meta/`.
const migrations = await readD1Migrations(path.join(root, 'drizzle'));

export default defineProject({
	plugins: [
		cloudflareTest({
			miniflare: {
				compatibilityDate: '2026-03-17',
				compatibilityFlags: ['nodejs_compat', 'nodejs_als'],
				d1Databases: ['D1'],
				bindings: {
					TEST_MIGRATIONS: migrations,
					// The auth routes refuse to run without these. Outbound calls to
					// Resend are intercepted by `installEmailInbox()`, never sent.
					RESEND_API_KEY: 'test-resend-key',
					RESEND_FROM_EMAIL: 'no-reply@test.local',
					APP_BASE_URL: 'https://test.local'
				}
			}
		})
	],
	resolve: {
		alias: {
			// The routes and services reach for SvelteKit's ambient modules; inside
			// the Workers pool there is no SvelteKit, so `dev`/`building` are stubbed.
			'$app/environment': path.join(root, 'src/lib/server/testing/app-environment.ts'),
			$lib: path.join(root, 'src/lib')
		}
	},
	test: {
		name: 'integration',
		expect: { requireAssertions: true },
		include: ['src/**/*.integration.spec.ts'],
		setupFiles: [path.join(root, 'src/lib/server/testing/apply-migrations.ts')]
	}
});
