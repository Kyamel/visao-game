import { dev } from '$app/environment';
import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

export type Db = DrizzleD1Database<typeof schema>;
export type DbExecutor = Db;

let devDbPromise: Promise<Db> | undefined;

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

export async function createDb(platform?: App.Platform): Promise<Db> {
	const d1 = platform?.env?.D1;
	if (d1) {
		return drizzle(d1, { schema });
	}

	if (dev) {
		devDbPromise ??= resolveLocalD1Binding().then((binding) => drizzle(binding, { schema }));
		return devDbPromise;
	}

	throw new Error(
		'D1 binding not found. Configure the "D1" binding in wrangler.jsonc and run the app with the Cloudflare platform available.'
	);
}

/**
 * Cloudflare D1 does not support Drizzle's `db.transaction()` wrapper in the Workers
 * runtime because `BEGIN` and `COMMIT` are issued as separate HTTP requests to a
 * stateless API — the transaction context is lost between calls.
 *
 * `runD1Transaction` works around this by extracting the raw D1 binding from the
 * Drizzle instance and sending all statements — including explicit BEGIN/COMMIT — in
 * a single `d1.batch()` call (one HTTP request). D1 processes the batch sequentially
 * on the same SQLite connection, so the transaction is honoured.
 *
 * Usage: build Drizzle write queries (insert/update/delete) without awaiting them,
 * then pass them as an array. All reads and ID generation must happen before calling
 * this function.
 */
export async function runD1Transaction(
	db: Db,
	queries: Array<{ toSQL(): { sql: string; params: unknown[] } }>
): Promise<void> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const d1: D1Database = (db as any).session.client;
	const stmts = queries.map((q) => {
		const { sql, params } = q.toSQL();
		return d1.prepare(sql).bind(...params);
	});
	await d1.batch([d1.prepare('BEGIN'), ...stmts, d1.prepare('COMMIT')]);
}

/**
 * @deprecated D1 transactions via Drizzle's callback wrapper are not supported in the
 * Workers runtime. Use `runD1Transaction` instead for atomic write groups.
 */
export async function runInTransaction<T>(
	db: Db,
	callback: (executor: DbExecutor) => Promise<T>
): Promise<T> {
	return callback(db);
}
