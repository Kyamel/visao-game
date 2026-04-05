import type { Db } from '$lib/server/db/client';
import { knownLoginDevices } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { count, eq, and } from 'drizzle-orm';

export type KnownLoginDevice = InferSelectModel<typeof knownLoginDevices>;

export const KnownLoginDeviceRepository = {
	async findByAccountAndHash(
		db: Db,
		accountId: string,
		deviceHash: string
	): Promise<KnownLoginDevice | null> {
		const rows = await db
			.select()
			.from(knownLoginDevices)
			.where(and(eq(knownLoginDevices.account_id, accountId), eq(knownLoginDevices.device_hash, deviceHash)))
			.limit(1);
		return rows[0] ?? null;
	},

	async countByAccountId(db: Db, accountId: string): Promise<number> {
		const rows = await db
			.select({ value: count() })
			.from(knownLoginDevices)
			.where(eq(knownLoginDevices.account_id, accountId));
		return rows[0]?.value ?? 0;
	},

	async create(
		db: Db,
		data: {
			accountId: string;
			deviceHash: string;
			deviceLabel: string;
			userAgent?: string;
			ipHash?: string;
		}
	): Promise<KnownLoginDevice> {
		const rows = await db
			.insert(knownLoginDevices)
			.values({
				account_id: data.accountId,
				device_hash: data.deviceHash,
				device_label: data.deviceLabel,
				user_agent: data.userAgent,
				last_ip_hash: data.ipHash
			})
			.returning();
		return rows[0];
	},

	async touch(
		db: Db,
		id: string,
		data: { deviceLabel: string; userAgent?: string; ipHash?: string }
	): Promise<KnownLoginDevice | null> {
		const rows = await db
			.update(knownLoginDevices)
			.set({
				device_label: data.deviceLabel,
				user_agent: data.userAgent,
				last_ip_hash: data.ipHash,
				last_seen_at: new Date().toISOString()
			})
			.where(eq(knownLoginDevices.id, id))
			.returning();
		return rows[0] ?? null;
	}
};
