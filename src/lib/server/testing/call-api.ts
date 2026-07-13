import { isHttpError, isRedirect, type Cookies } from '@sveltejs/kit';
import { env } from 'cloudflare:test';
import { createDb } from '$lib/server/db/client';
import type { CurrentPlayer } from '$lib/server/auth/current-player';
import {
	createAuthServiceFor,
	resolvePlayer as resolvePlayerFromCookies
} from '$lib/server/auth/resolve-player';

/**
 * HTTP-level driver for the API.
 *
 * Tests written against this describe request/response and database state, never
 * SvelteKit internals. A target can be a SvelteKit handler or the Hono app, so a
 * route can move between the two with its assertions untouched.
 */

const ORIGIN = 'https://test.local';
const DEFAULT_IP = '203.0.113.7';

export type ApiResponse<T = unknown> = {
	status: number;
	body: T;
	/** Cookie jar after the handler ran; carry it into the next `callApi`. */
	cookies: Record<string, string>;
	/** Set-Cookie headers written by this response, including security attributes. */
	setCookies: string[];
	/** Resolves the `platform.ctx.waitUntil()` work the handler scheduled. */
	settle: () => Promise<void>;
};

export type CallApiOptions = {
	method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	path?: string;
	body?: unknown;
	params?: Record<string, string>;
	query?: Record<string, string>;
	headers?: Record<string, string>;
	cookies?: Record<string, string>;
	ip?: string;
	/**
	 * Inject a player directly, skipping cookie resolution. Use `cookies` plus
	 * `resolvePlayer` instead when the test is about authentication itself.
	 */
	player?: CurrentPlayer | null;
	/** Mirror `hooks.server.ts`: resolve the session cookie into `locals.player`. */
	resolvePlayer?: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RouteHandler = (event: any) => Response | Promise<Response>;

/**
 * Anything with a `fetch`, i.e. the Hono app. The trailing args are `any[]`
 * because Hono types its `env` parameter concretely, and a narrower type here
 * would fail to accept it (parameter contravariance).
 */
type FetchTarget = {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	fetch: (request: Request, ...rest: any[]) => Response | Promise<Response>;
};

type CallTarget = RouteHandler | FetchTarget;

function isFetchTarget(target: CallTarget): target is FetchTarget {
	return typeof (target as FetchTarget).fetch === 'function';
}

function createCookieJar(initial: Record<string, string>) {
	const jar = new Map(Object.entries(initial));
	const setCookies: string[] = [];

	function serializeCookie(
		name: string,
		value: string,
		options: {
			path?: string;
			httpOnly?: boolean;
			secure?: boolean;
			sameSite?: boolean | string;
			maxAge?: number;
		} = {}
	): string {
		const parts = [`${name}=${encodeURIComponent(value)}`];
		if (options.path) parts.push(`Path=${options.path}`);
		if (options.httpOnly) parts.push('HttpOnly');
		if (options.secure) parts.push('Secure');
		if (options.sameSite) {
			parts.push(`SameSite=${options.sameSite === true ? 'Strict' : options.sameSite}`);
		}
		if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
		return parts.join('; ');
	}

	const cookies: Cookies = {
		get: (name) => jar.get(name),
		getAll: () => [...jar].map(([name, value]) => ({ name, value })),
		set: (name, value, options) => {
			jar.set(name, value);
			setCookies.push(serializeCookie(name, value, options));
		},
		delete: (name, options) => {
			jar.delete(name);
			setCookies.push(serializeCookie(name, '', { ...options, maxAge: 0 }));
		},
		serialize: (name, value) => `${name}=${encodeURIComponent(value)}`
	};

	return { cookies, jar, setCookies };
}

function applySetCookies(response: Response, jar: Map<string, string>): void {
	for (const header of response.headers.getSetCookie()) {
		const [pair, ...attributes] = header.split(';');
		const separator = pair.indexOf('=');
		if (separator < 0) continue;

		const name = pair.slice(0, separator).trim();
		const value = decodeURIComponent(pair.slice(separator + 1).trim());

		const expired = attributes.some((attribute) => {
			const [key, raw] = attribute.split('=');
			const flag = key.trim().toLowerCase();
			if (flag === 'max-age') return Number(raw) <= 0;
			if (flag === 'expires') return new Date(raw).getTime() <= Date.now();
			return false;
		});

		if (expired || value === '') jar.delete(name);
		else jar.set(name, value);
	}
}

export async function callApi<T = unknown>(
	target: CallTarget,
	options: CallApiOptions = {}
): Promise<ApiResponse<T>> {
	const {
		method = 'POST',
		path = '/',
		body,
		params = {},
		query = {},
		headers = {},
		cookies: initialCookies = {},
		ip = DEFAULT_IP,
		player = null,
		resolvePlayer = false
	} = options;

	const url = new URL(path, ORIGIN);
	for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

	const { cookies, jar, setCookies } = createCookieJar(initialCookies);

	const requestHeaders: Record<string, string> = { ...headers };
	if (jar.size > 0) {
		// Hono reads cookies off the request; the SvelteKit shim reads the jar.
		requestHeaders.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
	}

	const hasBody = body !== undefined && method !== 'GET';
	if (hasBody) requestHeaders['content-type'] ??= 'application/json';

	const request = new Request(url, {
		method,
		headers: requestHeaders,
		body: hasBody ? JSON.stringify(body) : undefined
	});

	const db = await createDb({ env } as unknown as App.Platform);

	const scheduled: Promise<unknown>[] = [];
	const resolved = resolvePlayer
		? await resolvePlayerFromCookies(createAuthServiceFor(db, env.JWT_SECRET), cookies, {
				allowRefresh: false
			})
		: null;
	const currentPlayer = resolvePlayer ? (resolved?.player ?? null) : player;

	const event = {
		request,
		url,
		params,
		cookies,
		locals: {
			db,
			player: currentPlayer,
			sessionId: resolved?.sessionId ?? null
		},
		getClientAddress: () => ip,
		platform: {
			env,
			ctx: { waitUntil: (p: Promise<unknown>) => scheduled.push(p), passThroughOnException() {} },
			caches: undefined,
			cf: undefined
		},
		setHeaders: () => {},
		fetch: globalThis.fetch,
		isDataRequest: false,
		isSubRequest: false,
		route: { id: path }
	};

	let response: Response;
	try {
		response = isFetchTarget(target)
			? await target.fetch(request, {
					db,
					player: currentPlayer,
					clientIp: ip,
					env,
					waitUntil: (promise: Promise<unknown>) => scheduled.push(promise)
				})
			: await target(event);
	} catch (err) {
		// SvelteKit normally turns thrown `error()`/`redirect()` into responses.
		if (isHttpError(err)) {
			response = Response.json(err.body, { status: err.status });
		} else if (isRedirect(err)) {
			response = new Response(null, {
				status: err.status,
				headers: { location: err.location }
			});
		} else {
			throw err;
		}
	}

	// A SvelteKit handler mutates the jar through the `cookies` shim; a Hono
	// handler answers with Set-Cookie headers. Fold those back in so callers see
	// one cookie jar either way.
	applySetCookies(response, jar);

	const text = await response.text();
	let parsed: unknown = text;
	if (text) {
		try {
			parsed = JSON.parse(text);
		} catch {
			/* keep raw text — a non-JSON body is itself a useful assertion */
		}
	}

	return {
		status: response.status,
		body: parsed as T,
		cookies: Object.fromEntries(jar),
		setCookies: [...setCookies, ...response.headers.getSetCookie()],
		settle: async () => {
			await Promise.all(scheduled);
		}
	};
}
