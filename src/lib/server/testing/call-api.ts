import { isHttpError, isRedirect, type Cookies } from '@sveltejs/kit';
import { env } from 'cloudflare:test';
import { createDb } from '$lib/server/db/client';
import { resolveCurrentPlayer, type CurrentPlayer } from '$lib/server/auth/current-player';

/**
 * HTTP-level driver for the API.
 *
 * Tests written against this describe request/response and database state, never
 * SvelteKit internals. When the API moves behind Hono, only the body of
 * `callApi` changes — it will build a `Request` and call `app.fetch` instead of
 * hand-rolling a `RequestEvent`. Every assertion above it survives untouched.
 */

const ORIGIN = 'https://test.local';
const DEFAULT_IP = '203.0.113.7';

export type ApiResponse<T = unknown> = {
	status: number;
	body: T;
	/** Cookie jar after the handler ran; carry it into the next `callApi`. */
	cookies: Record<string, string>;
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

function createCookieJar(initial: Record<string, string>) {
	const jar = new Map(Object.entries(initial));

	const cookies: Cookies = {
		get: (name) => jar.get(name),
		getAll: () => [...jar].map(([name, value]) => ({ name, value })),
		set: (name, value) => {
			jar.set(name, value);
		},
		delete: (name) => {
			jar.delete(name);
		},
		serialize: (name, value) => `${name}=${encodeURIComponent(value)}`
	};

	return { cookies, jar };
}

export async function callApi<T = unknown>(
	handler: RouteHandler,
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

	const hasBody = body !== undefined && method !== 'GET';
	const request = new Request(url, {
		method,
		headers: hasBody ? { 'content-type': 'application/json', ...headers } : headers,
		body: hasBody ? JSON.stringify(body) : undefined
	});

	const { cookies, jar } = createCookieJar(initialCookies);
	const db = await createDb({ env } as unknown as App.Platform);

	const scheduled: Promise<unknown>[] = [];
	const resolved = resolvePlayer ? await resolveCurrentPlayer(db, cookies) : null;

	const event = {
		request,
		url,
		params,
		cookies,
		locals: {
			db,
			player: resolvePlayer ? (resolved?.player ?? null) : player,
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
		response = await handler(event);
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
		settle: async () => {
			await Promise.all(scheduled);
		}
	};
}
