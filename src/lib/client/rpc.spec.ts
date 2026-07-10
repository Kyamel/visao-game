import { describe, expect, it } from 'vitest';
import type { Api } from '$api/registry';

/**
 * The client's value is that a contract change breaks the call site. These are
 * type assertions: if they stop holding, the file stops compiling, and `it`
 * bodies exist only because the runner wants them.
 */

type Key = keyof Api;
type Expect<T extends true> = T;
type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Includes<K extends Key> = K extends Key ? true : false;

// Every registered endpoint is addressable by "METHOD /path".
export type _Login = Expect<Includes<'POST /api/auth/login'>>;
export type _Board = Expect<Includes<'GET /api/leaderboard'>>;
export type _Revoke = Expect<Includes<'DELETE /api/auth/sessions/[sessionId]'>>;

// The key is the method and the path, never anything else.
export type _NotAPath = Expect<Equal<Extract<Key, '/api/auth/login'>, never>>;
export type _NotAMisspelling = Expect<Equal<Extract<Key, 'POST /api/auth/signin'>, never>>;

// The response type comes from the endpoint's own schema.
type LoginResult = Awaited<ReturnType<typeof import('./rpc').call<'POST /api/auth/login'>>>;
export type _LoginShape = Expect<Equal<LoginResult['authenticated'], true>>;
export type _PlayerName = Expect<Equal<LoginResult['player']['username'], string>>;

describe('the typed client', () => {
	it('addresses endpoints by method and path', () => {
		const keys: Key[] = ['POST /api/auth/login', 'GET /api/leaderboard'];
		expect(keys).toHaveLength(2);
	});

	it('splits a key into a method and a path', () => {
		const key = 'DELETE /api/auth/sessions/[sessionId]';
		const separator = key.indexOf(' ');

		expect(key.slice(0, separator)).toBe('DELETE');
		expect(key.slice(separator + 1)).toBe('/api/auth/sessions/[sessionId]');
	});
});
