import type { DbExecutor } from '$lib/server/db/client';
import { KnownLoginDeviceRepository } from '$lib/server/repositories/known-login-device-repository';

function toBase64Url(buffer: ArrayBuffer): string {
	return Buffer.from(buffer).toString('base64url');
}

function normalizeUserAgent(userAgent?: string): string {
	const normalized = userAgent?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
	return normalized || 'unknown-user-agent';
}

export async function hashDeviceFingerprint(userAgent?: string): Promise<string> {
	const input = normalizeUserAgent(userAgent);
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return toBase64Url(digest);
}

function pickBrowser(userAgent?: string): string {
	const ua = userAgent?.toLowerCase() ?? '';
	if (ua.includes('edg/')) return 'Edge';
	if (ua.includes('opr/') || ua.includes('opera')) return 'Opera';
	if (ua.includes('chrome/') && !ua.includes('edg/')) return 'Chrome';
	if (ua.includes('firefox/')) return 'Firefox';
	if (ua.includes('safari/') && !ua.includes('chrome/') && !ua.includes('chromium/'))
		return 'Safari';
	return 'navegador desconhecido';
}

function pickOs(userAgent?: string): string {
	const ua = userAgent?.toLowerCase() ?? '';
	if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios')) return 'iOS';
	if (ua.includes('android')) return 'Android';
	if (ua.includes('windows')) return 'Windows';
	if (ua.includes('mac os') || ua.includes('macintosh')) return 'macOS';
	if (ua.includes('linux')) return 'Linux';
	return 'sistema desconhecido';
}

export function describeDevice(userAgent?: string): string {
	return `${pickBrowser(userAgent)} em ${pickOs(userAgent)}`;
}

export async function rememberLoginDevice(
	db: DbExecutor,
	input: { accountId: string; ipHash?: string; userAgent?: string }
): Promise<{ deviceLabel: string; isNew: boolean; shouldAlert: boolean }> {
	const deviceHash = await hashDeviceFingerprint(input.userAgent);
	const deviceLabel = describeDevice(input.userAgent);
	const existing = await KnownLoginDeviceRepository.findByAccountAndHash(
		db,
		input.accountId,
		deviceHash
	);

	if (existing) {
		await KnownLoginDeviceRepository.touch(db, existing.id, {
			deviceLabel,
			userAgent: input.userAgent,
			ipHash: input.ipHash
		});
		return { deviceLabel, isNew: false, shouldAlert: false };
	}

	const knownCount = await KnownLoginDeviceRepository.countByAccountId(db, input.accountId);
	await KnownLoginDeviceRepository.create(db, {
		accountId: input.accountId,
		deviceHash,
		deviceLabel,
		userAgent: input.userAgent,
		ipHash: input.ipHash
	});

	return {
		deviceLabel,
		isNew: true,
		shouldAlert: knownCount > 0
	};
}
