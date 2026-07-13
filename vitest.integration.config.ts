import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineProject } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-pool-workers';

const root = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf-8'));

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
					APP_BASE_URL: 'https://test.local',
					JWT_SECRET: 'test-jwt-secret-not-a-real-one'
				}
			}
		})
	],
	resolve: {
		alias: {
			// The routes and services reach for SvelteKit's ambient modules; inside
			// the Workers pool there is no SvelteKit, so `dev`/`building` are stubbed.
			'$app/environment': path.join(root, 'src/lib/server/testing/app-environment.ts'),
			$api: path.join(root, 'src/api'),
			$assets: path.join(root, 'src/assets'),
			$lib: path.join(root, 'src/lib'),
			'fairplay-core': path.join(root, 'packages/fairplay-core/src'),
			'visao-engine': path.join(root, 'packages/visao-engine/src')
		}
	},
	define: {
		__APP_VERSION__: JSON.stringify(pkg.version)
	},
	test: {
		name: 'integration',
		expect: { requireAssertions: true },
		include: ['src/**/*.integration.spec.ts'],
		setupFiles: [path.join(root, 'src/lib/server/testing/apply-migrations.ts')]
	}
});
