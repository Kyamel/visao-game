import { env } from 'cloudflare:test';

const PRESERVED = new Set(['d1_migrations', '_cf_METADATA']);

let cachedTables: string[] | null = null;

async function listTables(): Promise<string[]> {
	if (cachedTables) return cachedTables;

	const { results } = await env.D1.prepare(
		"select name from sqlite_master where type = 'table' and name not like 'sqlite_%'"
	).all<{ name: string }>();

	const tables = results
		.map((row: { name: string }) => row.name)
		.filter((name: string) => !PRESERVED.has(name));

	cachedTables = tables;
	return tables;
}

/**
 * Empties every application table between tests.
 *
 * The Workers pool isolates storage per test *file*, not per test, so suites
 * that insert rows with unique constraints (accounts, emails) leak into each
 * other without this.
 *
 * The tables are drained in passes rather than in a fixed order: a delete that
 * still has referencing rows fails and is retried once its dependents are gone.
 * Neither shortcut works here — `PRAGMA defer_foreign_keys` does not carry into
 * `batch()` (that runs as its own session), and D1 does not implement
 * `PRAGMA foreign_key_list`, so the dependency graph cannot be read up front.
 */
export async function resetDatabase(): Promise<void> {
	let remaining = await listTables();

	while (remaining.length > 0) {
		const failed: string[] = [];

		for (const table of remaining) {
			try {
				await env.D1.prepare(`delete from "${table}"`).run();
			} catch {
				failed.push(table);
			}
		}

		if (failed.length === remaining.length) {
			throw new Error(`Cannot resolve delete order; stuck on: ${failed.join(', ')}`);
		}

		remaining = failed;
	}
}
