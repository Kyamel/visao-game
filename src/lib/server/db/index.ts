import { drizzle } from 'drizzle-orm/d1';
import { type DrizzleD1Database } from 'drizzle-orm/d1';
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';
import { type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import { dev } from '$app/environment';

/** Union type covering both local SQLite (dev) and Cloudflare D1 (prod). */
export type Db =
  | BetterSQLite3Database<typeof schema>
  | DrizzleD1Database<typeof schema>;

let _devDb: BetterSQLite3Database<typeof schema> | undefined;

export function createDb(platform?: App.Platform): Db {
	if (dev) {
		if (!_devDb) {
			const sqlite = new Database('local.db');
			_devDb = drizzleSqlite(sqlite, { schema });
		}
		return _devDb;
	}

	const d1 = platform?.env?.D1;
	if (!d1) {
		throw new Error(
			'D1 binding not found. Configure a "D1" binding in wrangler.jsonc and the Cloudflare dashboard.'
		);
	}
	return drizzle(d1, { schema });
}
