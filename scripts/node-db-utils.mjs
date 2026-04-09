import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { sql } from 'drizzle-orm';

export const NODE_MIGRATIONS_FOLDER = 'drizzle';

export async function hasAppSchema(db) {
	const [schemaTable] = await db.values(
		sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('accounts', 'runs') LIMIT 1`
	);

	return Boolean(schemaTable);
}

export async function hasNodeMigrationLedger(db) {
	const [migrationsTable] = await db.values(
		sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations' LIMIT 1`
	);

	return Boolean(migrationsTable);
}

export async function bootstrapNodeMigrationLedger(db, migrationsFolder = NODE_MIGRATIONS_FOLDER) {
	const hasSchema = await hasAppSchema(db);
	if (!hasSchema) return false;

	const hasLedger = await hasNodeMigrationLedger(db);
	if (hasLedger) return false;

	const journalPath = path.join(migrationsFolder, 'meta', '_journal.json');
	const journal = JSON.parse(await readFile(journalPath, 'utf8'));
	const firstEntry = journal.entries[0];

	if (!firstEntry) {
		throw new Error(`No migrations found in ${migrationsFolder}.`);
	}

	const sqlPath = path.join(migrationsFolder, `${firstEntry.tag}.sql`);
	const sqlContents = await readFile(sqlPath, 'utf8');
	const hash = crypto.createHash('sha256').update(sqlContents).digest('hex');

	await db.run(sql`
		CREATE TABLE IF NOT EXISTS ${sql.identifier('__drizzle_migrations')} (
			id SERIAL PRIMARY KEY,
			hash text NOT NULL,
			created_at numeric
		)
	`);

	await db.run(
		sql`INSERT INTO ${sql.identifier('__drizzle_migrations')} ("hash", "created_at") VALUES(${hash}, ${firstEntry.when})`
	);

	return true;
}
