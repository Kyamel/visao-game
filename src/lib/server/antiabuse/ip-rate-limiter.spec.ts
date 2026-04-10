import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client/node';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { drizzle } from 'drizzle-orm/libsql/node';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '$lib/server/db/client';
import * as schema from '$lib/server/db/schema';
import { checkIpRateLimit } from './ip-rate-limiter';

describe('checkIpRateLimit', () => {
	let client: Client;
	let db: Db;
	let databasePath: string;

	beforeEach(async () => {
		databasePath = path.join(tmpdir(), `visao-game-rate-limit-${randomUUID()}.db`);
		client = createClient({ url: `file:${databasePath}` });
		const libsqlDb = drizzle(client, { schema }) as LibSQLDatabase<typeof schema>;

		await migrate(libsqlDb, { migrationsFolder: 'drizzle' });
		db = libsqlDb as unknown as Db;
	});

	afterEach(async () => {
		await client.close();
		await Promise.all([
			rm(databasePath, { force: true }),
			rm(`${databasePath}-shm`, { force: true }),
			rm(`${databasePath}-wal`, { force: true })
		]);
	});

	it('blocks after reaching the max attempts for the same namespace and hashed key', async () => {
		await expect(checkIpRateLimit(db, 'register', 'ip-hash-1', 2, 60_000)).resolves.toBe(true);
		await expect(checkIpRateLimit(db, 'register', 'ip-hash-1', 2, 60_000)).resolves.toBe(true);
		await expect(checkIpRateLimit(db, 'register', 'ip-hash-1', 2, 60_000)).resolves.toBe(false);
	});

	it('tracks limits independently per namespace and hashed key', async () => {
		await expect(checkIpRateLimit(db, 'register', 'ip-hash-1', 1, 60_000)).resolves.toBe(true);
		await expect(checkIpRateLimit(db, 'verify-email', 'ip-hash-1', 1, 60_000)).resolves.toBe(true);
		await expect(checkIpRateLimit(db, 'register', 'ip-hash-2', 1, 60_000)).resolves.toBe(true);
	});
});
