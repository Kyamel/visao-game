import { describe, expect, it } from 'vitest';
import type { Api } from '$api/registry';
import { apiContract } from '$api/contract';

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

// Every registered endpoint is addressable by a named client method.
export type _Login = Expect<Includes<'login'>>;
export type _Board = Expect<Includes<'listLeaderboard'>>;
export type _Revoke = Expect<Includes<'revokeSession'>>;

// The key is a method name, never an HTTP/path string.
export type _NotAPath = Expect<Equal<Extract<Key, '/api/auth/login'>, never>>;
export type _NotAMisspelling = Expect<Equal<Extract<Key, 'POST /api/auth/signin'>, never>>;

// The response type comes from the endpoint's own schema.
type LoginResult = Awaited<ReturnType<typeof import('./rpc').rpc.login>>;
export type _LoginShape = Expect<Equal<LoginResult['authenticated'], true>>;
export type _PlayerName = Expect<Equal<LoginResult['player']['username'], string>>;

describe('the typed client', () => {
	it('addresses endpoints by client method name', () => {
		const keys: Key[] = ['login', 'listLeaderboard'];
		expect(keys).toHaveLength(2);
	});

	it('keeps method and path in the internal contract map', () => {
		expect(apiContract.revokeSession).toEqual({
			method: 'DELETE',
			path: '/api/auth/sessions/[sessionId]'
		});
	});
});
