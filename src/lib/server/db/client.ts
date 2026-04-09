import { dev } from '$app/environment';
import { drizzle as drizzleD1, type DrizzleD1Database } from 'drizzle-orm/d1';
import { drizzle as drizzleLibsql } from 'drizzle-orm/libsql/node';
import { createClient } from '@libsql/client/node';
import * as schema from './schema';

type D1Db = DrizzleD1Database<typeof schema>;
export type Db = D1Db;
export type DbExecutor = Db;

let devDbPromise: Promise<D1Db> | undefined;
let nodeDbPromise: Promise<Db> | undefined;

async function resolveLocalD1Binding(): Promise<D1Database> {
	const { getPlatformProxy } = await import('wrangler');
	const proxy = await getPlatformProxy<App.Platform['env']>({
		configPath: 'wrangler.jsonc',
		persist: true
	});

	if (!proxy.env?.D1) {
		throw new Error('Wrangler local D1 binding not found.');
	}

	return proxy.env.D1;
}

function resolveNodeDatabaseUrl(): string | undefined {
	return process.env.DATABASE_URL;
}

function createNodeDb(databaseUrl: string): Db {
	const client = createClient({ url: databaseUrl });

	return drizzleLibsql(client, { schema }) as unknown as Db;
}

export async function createDb(platform?: App.Platform): Promise<Db> {
	const d1 = platform?.env?.D1;
	if (d1) {
		return drizzleD1(d1, { schema });
	}

	const nodeDatabaseUrl = resolveNodeDatabaseUrl();
	if (nodeDatabaseUrl) {
		nodeDbPromise ??= Promise.resolve(createNodeDb(nodeDatabaseUrl));
		return nodeDbPromise;
	}

	if (dev) {
		devDbPromise ??= resolveLocalD1Binding().then((binding) => drizzleD1(binding, { schema }));
		return devDbPromise;
	}

	throw new Error(
		'D1 binding not found. For Cloudflare, configure "D1" in wrangler.jsonc. For VPS/Node, define DATABASE_URL (for example, file:/data/visao-game.db).'
	);
}

/**
 * Executes a group of Drizzle write queries atomically via the current adapter's
 * batch API. This keeps the auth flows aligned across both D1 and libsql.
 *
 * Usage: build Drizzle insert/update/delete queries without awaiting them, then
 * pass the array here. All reads and ID pre-generation must happen before calling
 * this function.
 */
export async function runD1Transaction(
	db: Db,
	queries: [unknown, ...unknown[]]
): Promise<void> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	await db.batch(queries as any);
}
