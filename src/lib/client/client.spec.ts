import { describe, expect, it } from 'vitest';
import { client, clientResponse } from './client';

/**
 * The client's value is that a contract change breaks the call site. These are
 * type assertions: if they stop holding, the file stops compiling, and the `it`
 * body exists only because the runner wants one.
 */

type Expect<T extends true> = T;
type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// The call path is the URL: literal segments are properties, the method is `$m`.
type LoginResult = Awaited<ReturnType<typeof client.api.auth.login.$post>>;
export type _LoginShape = Expect<Equal<LoginResult['authenticated'], true>>;
export type _PlayerName = Expect<Equal<LoginResult['player']['username'], string>>;

// A route parameter (`[runId]`) is a callable segment, not part of the args.
type StatusFn = typeof client.api.run;
export type _RunIsCallable = Expect<StatusFn extends (value: string | number) => unknown ? true : false>;
type StatusResult = Awaited<ReturnType<ReturnType<typeof client.api.run>['status']['$get']>>;
export type _StatusShape = Expect<Equal<StatusResult['success'], boolean>>;

// A node can be both a leaf and callable: list sessions vs revoke one.
export type _ListSessions = Expect<
	typeof client.api.auth.sessions.$get extends (...args: never) => unknown ? true : false
>;
export type _RevokeSession = Expect<
	typeof client.api.auth.sessions extends (value: string | number) => { $delete: unknown }
		? true
		: false
>;

// The raw variant surfaces status/headers instead of throwing.
type RawLeaderboard = Awaited<ReturnType<typeof clientResponse.api.leaderboard.$get>>;
export type _RawHasStatus = Expect<Equal<RawLeaderboard['status'], number>>;

describe('the dotted client', () => {
	it('exposes the api tree and its raw twin', () => {
		expect(typeof client.api.auth.login.$post).toBe('function');
		expect(typeof clientResponse.api.leaderboard.$get).toBe('function');
	});
});
