import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql/node';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { bootstrapNodeMigrationLedger, NODE_MIGRATIONS_FOLDER } from './node-db-utils.mjs';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
	throw new Error('DATABASE_URL is required to run Node/VPS migrations.');
}

const client = createClient({ url: databaseUrl });
const db = drizzle(client);

try {
	const bootstrappedLedger = await bootstrapNodeMigrationLedger(db);
	if (bootstrappedLedger) {
		console.info(`[db:migrate] initialized Node migration ledger from current schema in ${databaseUrl}`);
	}

	await migrate(db, { migrationsFolder: NODE_MIGRATIONS_FOLDER });
	console.info(`[db:migrate] applied Node migrations to ${databaseUrl}`);
} finally {
	await client.close();
}
