import { defineConfig } from 'drizzle-kit';

// O fluxo oficial do projeto usa migrations aplicadas via Wrangler D1.
// `db:generate` so precisa do schema, entao um sqlite em memoria ja basta
// quando DATABASE_URL nao estiver definido.
const databaseUrl = process.env.DATABASE_URL ?? ':memory:';

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	dialect: 'sqlite',
	dbCredentials: { url: databaseUrl },
	verbose: true,
	strict: true
});
