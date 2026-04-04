import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import {
	createPlayerIdentityToken,
	readPlayerIdentity,
	writePlayerIdentity
} from './player-identity';

type CookieRecord = { value: string; options?: unknown };

function createCookieJar(initial?: Record<string, string>) {
	const store = new Map<string, CookieRecord>();

	for (const [key, value] of Object.entries(initial ?? {})) {
		store.set(key, { value });
	}

	return {
		cookies: {
			get(name: string) {
				return store.get(name)?.value;
			},
			getAll() {
				return Array.from(store.entries()).map(([name, record]) => ({ name, value: record.value }));
			},
			set(name: string, value: string, options?: unknown) {
				store.set(name, { value, options });
			},
			delete(name: string) {
				store.delete(name);
			},
			serialize(name: string, value: string) {
				return `${name}=${value}`;
			}
		} satisfies Cookies,
		getRecord(name: string) {
			return store.get(name) ?? null;
		}
	};
}

describe('player identity cookie', () => {
	it('round-trips a signed player identity token through cookies', async () => {
		const { cookies, getRecord } = createCookieJar();

		await writePlayerIdentity(cookies, 'player-123', 'test-secret');

		const record = getRecord('vj_player_identity');
		expect(record?.value).toBeTypeOf('string');
		expect(await readPlayerIdentity(cookies, 'test-secret')).toBe('player-123');
	});

	it('rejects tampered tokens', async () => {
		const token = await createPlayerIdentityToken('player-123', 'test-secret');
		const parts = token.split('.');
		const tamperedPayload = Buffer.from(
			JSON.stringify({ playerId: 'player-999', issuedAt: Date.now() }),
			'utf-8'
		).toString('base64url');

		const { cookies } = createCookieJar({
			vj_player_identity: `${parts[0]}.${tamperedPayload}.${parts[2]}`
		});

		expect(await readPlayerIdentity(cookies, 'test-secret')).toBeNull();
	});
});
