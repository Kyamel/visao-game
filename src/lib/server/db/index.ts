import { drizzle } from 'drizzle-orm/d1';
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import { env } from '$env/dynamic/private';
import { dev } from '$app/environment';

let db: ReturnType<typeof drizzle> | ReturnType<typeof drizzleSqlite>;

if (dev) {
	// Em desenvolvimento, usar SQLite local
	const sqlite = new Database('db.sqlite');
	db = drizzleSqlite(sqlite, { schema });
} else {
	// Em produção, usar D1
	// O D1 binding será injetado pelo Cloudflare
	const d1 = (globalThis as any).D1;
	if (!d1) throw new Error('D1 binding not found');
	db = drizzle(d1, { schema });
}

export { db };
