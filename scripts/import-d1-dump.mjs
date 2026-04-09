import { readFile } from 'node:fs/promises';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql/node';
import { bootstrapNodeMigrationLedger, hasAppSchema } from './node-db-utils.mjs';

const databaseUrl = process.env.DATABASE_URL;
const dumpPath = process.env.D1_DUMP_PATH;
const forceImport = process.env.FORCE_D1_IMPORT === '1';

if (!databaseUrl) {
	throw new Error('DATABASE_URL is required to import a D1 dump.');
}

if (!dumpPath) {
	throw new Error('D1_DUMP_PATH is required to import a D1 dump.');
}

const client = createClient({ url: databaseUrl });
const db = drizzle(client);

try {
	const schemaExists = await hasAppSchema(db);
	if (schemaExists && !forceImport) {
		console.info(`[db:import-d1] schema already exists in ${databaseUrl}; skipping import`);
	} else {
		const dumpSql = await readFile(dumpPath, 'utf8');
		await client.executeMultiple(dumpSql);
		console.info(`[db:import-d1] imported ${dumpPath} into ${databaseUrl}`);
	}

	const bootstrappedLedger = await bootstrapNodeMigrationLedger(db);
	if (bootstrappedLedger) {
		console.info(`[db:import-d1] initialized Node migration ledger after D1 import`);
	}
} finally {
	await client.close();
}
