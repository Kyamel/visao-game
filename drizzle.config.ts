import { defineConfig } from 'drizzle-kit';

// For local development: DATABASE_URL=file:local.db drizzle-kit push
// For D1 production migrations: use wrangler d1 migrations apply
//   npx wrangler d1 migrations apply visao-game-db --remote

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	dialect: 'sqlite',
	dbCredentials: { url: process.env.DATABASE_URL },
	verbose: true,
	strict: true
});
