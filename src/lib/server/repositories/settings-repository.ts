import { eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import { systemSettings } from '$lib/server/db/schema';

export const SettingsRepository = {
	async get(db: Db, key: string): Promise<string | null> {
		const row = await db
			.select({ value: systemSettings.value })
			.from(systemSettings)
			.where(eq(systemSettings.key, key))
			.get();
		return row?.value ?? null;
	},

	async set(db: Db, key: string, value: string): Promise<void> {
		await db
			.insert(systemSettings)
			.values({ key, value, updated_at: new Date().toISOString() })
			.onConflictDoUpdate({
				target: systemSettings.key,
				set: { value, updated_at: new Date().toISOString() }
			});
	}
};
