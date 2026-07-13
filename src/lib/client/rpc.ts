import type { z } from 'zod';
import type { Api } from '$api/registry';
import { apiContract } from '$api/contract';
import { apiFetch } from './api';

/**
 * Typed client over the endpoint registry.
 *
 * Both imports above are `import type`, so `verbatimModuleSyntax` erases them at
 * build and the browser bundle contains none of the server code they reach.
 * A contract change therefore breaks the call site at compile time, without the
 * client depending on the server at runtime.
 */

type Key = keyof Api;

type SpecOf<K extends Key> = Api[K]['spec'];
type EmptyRequestSpec = { query?: undefined; params?: undefined; body?: undefined };
type RequestOfSpec<K extends Key> = SpecOf<K> extends { request?: infer R }
	? NonNullable<R>
	: EmptyRequestSpec;
type ResponseOfSpec<K extends Key> =
	SpecOf<K> extends { response?: infer R }
		? NonNullable<R> extends { schema: infer S }
			? S
			: undefined
		: undefined;

type QueryOf<K extends Key> = RequestOfSpec<K> extends { query?: infer Q } ? Q : undefined;
type ParamsOf<K extends Key> = RequestOfSpec<K> extends { params?: infer P } ? P : undefined;
type BodyOf<K extends Key> = RequestOfSpec<K> extends { body?: infer B } ? B : undefined;
type ResultOf<K extends Key> = ResponseOfSpec<K>;

type In<T> = T extends z.ZodType ? z.input<T> : never;
type Out<T> = T extends z.ZodType ? z.output<T> : void;

/** Only the parts an endpoint actually declares are accepted, or required. */
type RequestOf<K extends Key> = (QueryOf<K> extends z.ZodType
	? { query: In<QueryOf<K>> }
	: { query?: never }) &
	(ParamsOf<K> extends z.ZodType ? { params: In<ParamsOf<K>> } : { params?: never }) &
	(BodyOf<K> extends z.ZodType ? { body: In<BodyOf<K>> } : { body?: never });

type HasRequest<K extends Key> =
	QueryOf<K> extends z.ZodType
		? true
		: ParamsOf<K> extends z.ZodType
			? true
			: BodyOf<K> extends z.ZodType
				? true
				: false;

export type ApiKey = Key;
export type ApiRequest<K extends Key> = RequestOf<K>;
export type ApiResult<K extends Key> = Out<ResultOf<K>>;

export type RpcOptions = {
	apiBaseUrl?: string | URL;
};

type ArgsOf<K extends Key> = HasRequest<K> extends true
	? [request: RequestOf<K>, options?: RpcOptions]
	: [request?: RequestOf<K>, options?: RpcOptions];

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

function buildUrl(path: string, params?: Record<string, string>, query?: Record<string, unknown>) {
	const filled = path.replace(/\[([^\]]+)\]/g, (_, name: string) => {
		const value = params?.[name];
		if (value === undefined) throw new Error(`Missing path parameter "${name}" for ${path}`);
		return encodeURIComponent(value);
	});

	const search = new URLSearchParams();
	for (const [name, value] of Object.entries(query ?? {})) {
		if (value !== undefined && value !== null) search.set(name, String(value));
	}

	const suffix = search.toString();
	return suffix ? `${filled}?${suffix}` : filled;
}

function withBaseUrl(path: string, options: RpcOptions = {}) {
	if (!options.apiBaseUrl) return path;
	return new URL(path, options.apiBaseUrl).toString();
}

function responseHeadersToRecord(headers: Headers): Record<string, string> {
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

export async function request<K extends Key>(
	key: K,
	...args: ArgsOf<K>
): Promise<RpcResponse<ApiResult<K>>> {
	const [request, options] = args;
	const { method, path } = apiContract[key];

	const body = (request as { body?: unknown } | undefined)?.body;
	const url = buildUrl(
		path,
		(request as { params?: Record<string, string> } | undefined)?.params,
		(request as { query?: Record<string, unknown> } | undefined)?.query
	);
	const response = await apiFetch(
		withBaseUrl(url, options),
		{
			method,
			...(body !== undefined
				? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
				: {})
		}
	);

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
		data: response.status === 204 ? (undefined as ApiResult<K>) : (data as ApiResult<K>)
	};
}

export async function call<K extends Key>(key: K, ...args: ArgsOf<K>): Promise<ApiResult<K>> {
	const response = await request(key, ...args);
	if (!response.ok) {
		throw new ApiClientError(
			response.status,
			response.message,
			responseHeadersToRecord(response.headers)
		);
	}

	return response.data;
}

type RpcClient = {
	[K in Key]: (...args: ArgsOf<K>) => Promise<ApiResult<K>>;
};

type RpcRequestClient = {
	[K in Key]: (...args: ArgsOf<K>) => Promise<RpcResponse<ApiResult<K>>>;
};

export const rpc = new Proxy(
	{},
	{
		get: (_, key: string) => (...args: unknown[]) => call(key as Key, ...(args as ArgsOf<Key>))
	}
) as RpcClient;

export const rpcRequest = new Proxy(
	{},
	{
		get: (_, key: string) => (...args: unknown[]) =>
			request(key as Key, ...(args as ArgsOf<Key>))
	}
) as RpcRequestClient;
