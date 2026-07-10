import { applyD1Migrations, env } from 'cloudflare:test';

// The pool gives each test file its own storage, so this seeds a fresh schema
// per file rather than sharing one migrated database across the suite.
await applyD1Migrations(env.D1, env.TEST_MIGRATIONS);
