import { and, count, eq, gt, lte } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import { rateLimitAttempts } from '$lib/server/db/schema';

/**
 * Fixed-window rate limiter backed by the app database so it works in both
 * Cloudflare D1 and Node/libsql deployments.
 *
 * The caller should pass a stable hashed key, such as `hashIp(getClientAddress())`,
 * to avoid storing raw IP addresses.
 */
export async function checkIpRateLimit(
	db: Db,
	namespace: string,
	keyHash: string,
	maxCount: number,
	windowMs: number
): Promise<boolean> {
	const windowStart = new Date(Date.now() - windowMs).toISOString();

	await db.delete(rateLimitAttempts).where(
		and(
			eq(rateLimitAttempts.namespace, namespace),
			eq(rateLimitAttempts.key_hash, keyHash),
			lte(rateLimitAttempts.attempted_at, windowStart)
		)
	);

	const [{ value: recentAttempts }] = await db
		.select({ value: count() })
		.from(rateLimitAttempts)
		.where(
			and(
				eq(rateLimitAttempts.namespace, namespace),
				eq(rateLimitAttempts.key_hash, keyHash),
				gt(rateLimitAttempts.attempted_at, windowStart)
			)
		);

	if (recentAttempts >= maxCount) return false;

	await db.insert(rateLimitAttempts).values({
		namespace,
		key_hash: keyHash
	});

	return true;
}
