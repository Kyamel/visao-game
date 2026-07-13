import type { z } from 'zod';
import type { HttpMethod } from '$api/endpoint';
import type { Api } from '$api/registry';
import { apiFetch } from './api';

/**
 * Typed client over the endpoint registry, in the shape of Hono's `hc` — the
 * call path *is* the URL, so there is no second copy of the routes anywhere:
 *
 *   client.api.auth.login.$post({ body })
 *   client.api.run(runId).status.$get()
 *   client.api.auth.sessions(sessionId).$delete()
 *
 * A literal path segment is a property; a route parameter (`[runId]`) is a
 * function that takes its value; the method is `$get`/`$post`/`$delete`/…. The
 * whole tree is derived from `type Api`, which is `import type` — erased at
 * build, so the browser bundle carries none of the server code it reaches.
 *
 * `client.<…>.$m()` returns the parsed data and throws `ApiClientError` on a
 * non-2xx; `clientResponse.<…>.$m()` returns the full `RpcResponse` for the few
 * callers that branch on status/headers.
 */

/* --------------------------- shared value layer ---------------------------- */

export type RpcOptions = {
	apiBaseUrl?: string | URL;
};

export class ApiClientError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly responseHeaders: Record<string, string> = {}
	) {
		super(message);
		this.name = 'ApiClientError';
	}
}

export type RpcResponse<T> =
	| { ok: true; status: number; headers: Headers; data: T }
	| { ok: false; status: number; headers: Headers; message: string; data: unknown };

type CallArgs = { query?: Record<string, unknown>; body?: unknown };

function withBaseUrl(path: string, options: RpcOptions = {}) {
	if (!options.apiBaseUrl) return path;
	return new URL(path, options.apiBaseUrl).toString();
}

function withQuery(path: string, query?: Record<string, unknown>) {
	const search = new URLSearchParams();
	for (const [name, value] of Object.entries(query ?? {})) {
		if (value !== undefined && value !== null) search.set(name, String(value));
	}
	const suffix = search.toString();
	return suffix ? `${path}?${suffix}` : path;
}

function headersToRecord(headers: Headers): Record<string, string> {
	const result: Record<string, string> = {};
	headers.forEach((value, key) => {
		result[key] = value;
	});
	return result;
}

async function readJsonIfPresent(response: Response): Promise<unknown> {
	const contentType = response.headers.get('content-type') ?? '';
	if (!contentType.includes('application/json')) return undefined;
	try {
		return await response.json();
	} catch {
		return undefined;
	}
}

async function readError(response: Response, body: unknown): Promise<string> {
	if (body && typeof body === 'object' && 'message' in body) {
		const message = (body as { message?: unknown }).message;
		if (typeof message === 'string') return message;
	}
	try {
		const text = await response.text();
		return text || `Request failed (${response.status})`;
	} catch {
		return `Request failed (${response.status})`;
	}
}

async function performRequest(
	method: string,
	segments: string[],
	args: CallArgs | undefined,
	options: RpcOptions | undefined
): Promise<RpcResponse<unknown>> {
	const path = withQuery(`/${segments.join('/')}`, args?.query);
	const body = args?.body;
	const response = await apiFetch(withBaseUrl(path, options), {
		method,
		...(body !== undefined
			? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
			: {})
	});

	const data = await readJsonIfPresent(response);
	if (!response.ok) {
		return {
			ok: false,
			status: response.status,
			headers: response.headers,
			message: await readError(response, data),
			data
		};
	}
	return {
		ok: true,
		status: response.status,
		headers: response.headers,
		data: response.status === 204 ? undefined : data
	};
}

const METHOD_PROPS = new Set(['$get', '$post', '$put', '$patch', '$delete']);

/**
 * One proxy per accumulated path. Reading a property appends a literal segment
 * (or, for `$method`, ends the chain and fires the request); calling appends a
 * route-parameter value. No path templates and no metadata — the segments *are*
 * the URL.
 */
function makeProxy(segments: string[], mode: 'data' | 'raw'): unknown {
	// The target is callable so the `apply` trap (route parameters) fires.
	const target = () => undefined;

	return new Proxy(target, {
		get(_t, prop) {
			if (typeof prop !== 'string') return undefined;
			// Guard accidental `await client.…` (a forgotten `$method`).
			if (prop === 'then' || prop === 'catch' || prop === 'finally') return undefined;

			if (METHOD_PROPS.has(prop)) {
				const method = prop.slice(1).toUpperCase();
				return async (args?: CallArgs, options?: RpcOptions) => {
					const response = await performRequest(method, segments, args, options);
					if (mode === 'raw') return response;
					if (!response.ok) {
						throw new ApiClientError(
							response.status,
							response.message,
							headersToRecord(response.headers)
						);
					}
					return response.data;
				};
			}

			return makeProxy([...segments, prop], mode);
		},
		apply(_t, _this, callArgs) {
			return makeProxy([...segments, String(callArgs[0])], mode);
		}
	});
}

/* ------------------------------- type layer -------------------------------- */

type In<T> = T extends z.ZodType ? z.input<T> : never;
type Out<T> = T extends z.ZodType ? z.output<T> : void;

type SpecOf<K extends keyof Api> = Api[K]['spec'];
type ReqOf<K extends keyof Api> = SpecOf<K> extends { request?: infer R }
	? NonNullable<R>
	: Record<never, never>;
type QueryOf<K extends keyof Api> = ReqOf<K> extends { query?: infer Q } ? Q : undefined;
type BodyOf<K extends keyof Api> = ReqOf<K> extends { body?: infer B } ? B : undefined;
type ResOf<K extends keyof Api> =
	SpecOf<K> extends { response?: infer R }
		? NonNullable<R> extends { schema: infer S }
			? S
			: undefined
		: undefined;

/** Route parameters ride the call chain, so a method only carries query + body. */
type MethodArgs<K extends keyof Api> = (QueryOf<K> extends z.ZodType
	? { query: In<QueryOf<K>> }
	: { query?: never }) &
	(BodyOf<K> extends z.ZodType ? { body: In<BodyOf<K>> } : { body?: never });

type HasArgs<K extends keyof Api> = QueryOf<K> extends z.ZodType
	? true
	: BodyOf<K> extends z.ZodType
		? true
		: false;

type Returns<K extends keyof Api, Mode extends 'data' | 'raw'> = Mode extends 'raw'
	? Promise<RpcResponse<Out<ResOf<K>>>>
	: Promise<Out<ResOf<K>>>;

type Leaf<K extends keyof Api, Mode extends 'data' | 'raw'> = HasArgs<K> extends true
	? (args: MethodArgs<K>, options?: RpcOptions) => Returns<K, Mode>
	: (args?: MethodArgs<K>, options?: RpcOptions) => Returns<K, Mode>;

/** `/api/run/[runId]/status` → `['api','run','[runId]','status']`. */
type Split<S extends string> = S extends `${infer H}/${infer T}` ? [H, ...Split<T>] : [S];
type Segments<P extends string> = P extends `/${infer R}` ? Split<R> : Split<P>;

type Entry = {
	[K in keyof Api]: { segs: Segments<SpecOf<K>['path']>; method: SpecOf<K>['method']; key: K };
}[keyof Api];

type FirstSeg<E> = E extends { segs: [infer H, ...unknown[]] } ? (H extends string ? H : never) : never;
type LiteralFirst<E> = Exclude<FirstSeg<E>, `[${string}]`>;
type ParamFirst<E> = Extract<FirstSeg<E>, `[${string}]`>;

type AdvanceLiteral<E, Seg extends string> = E extends {
	segs: [Seg, ...infer R];
	method: infer M;
	key: infer K;
}
	? { segs: R; method: M; key: K }
	: never;

type AdvanceParam<E> = E extends { segs: [`[${string}]`, ...infer R]; method: infer M; key: infer K }
	? { segs: R; method: M; key: K }
	: never;

type MethodLeaves<
	E extends { method: HttpMethod; key: keyof Api },
	Mode extends 'data' | 'raw'
> = {
	[M in E['method'] as `$${Lowercase<M>}`]: Leaf<
		E extends { method: M; key: infer K extends keyof Api } ? K : never,
		Mode
	>;
};

type LiteralChildren<E, Mode extends 'data' | 'raw'> = {
	[Seg in LiteralFirst<E>]: Tree<AdvanceLiteral<E, Seg>, Mode>;
};

type ParamChild<E, Mode extends 'data' | 'raw'> = [ParamFirst<E>] extends [never]
	? unknown
	: (value: string | number) => Tree<AdvanceParam<E>, Mode>;

type Tree<E, Mode extends 'data' | 'raw'> = MethodLeaves<
	Extract<E, { segs: []; method: HttpMethod; key: keyof Api }>,
	Mode
> &
	LiteralChildren<E, Mode> &
	ParamChild<E, Mode>;

export type Client = Tree<Entry, 'data'>;
export type ClientResponse = Tree<Entry, 'raw'>;

/** Throws `ApiClientError` on non-2xx; returns the parsed, typed body. */
export const client = makeProxy([], 'data') as Client;

/** Returns the full `RpcResponse`; for callers that branch on status/headers. */
export const clientResponse = makeProxy([], 'raw') as ClientResponse;
