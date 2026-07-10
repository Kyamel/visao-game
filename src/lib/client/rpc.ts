import type { z } from 'zod';
import type { Api } from '$api/registry';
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
type RequestOfSpec<K extends Key> = NonNullable<SpecOf<K>['request']>;

type QueryOf<K extends Key> = RequestOfSpec<K>['query'];
type ParamsOf<K extends Key> = RequestOfSpec<K>['params'];
type BodyOf<K extends Key> = RequestOfSpec<K>['body'];
type ResultOf<K extends Key> = NonNullable<SpecOf<K>['response']>['schema'];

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

export class ApiClientError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
		this.name = 'ApiClientError';
	}
}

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

async function readError(response: Response): Promise<string> {
	try {
		const body = (await response.json()) as { message?: string };
		return body.message ?? `Request failed (${response.status})`;
	} catch {
		return `Request failed (${response.status})`;
	}
}

export async function call<K extends Key>(
	key: K,
	...args: HasRequest<K> extends true ? [request: RequestOf<K>] : [request?: RequestOf<K>]
): Promise<Out<ResultOf<K>>> {
	const [request] = args;
	const separator = key.indexOf(' ');
	const method = key.slice(0, separator);
	const path = key.slice(separator + 1);

	const body = (request as { body?: unknown } | undefined)?.body;
	const response = await apiFetch(
		buildUrl(
			path,
			(request as { params?: Record<string, string> } | undefined)?.params,
			(request as { query?: Record<string, unknown> } | undefined)?.query
		),
		{
			method,
			...(body !== undefined
				? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
				: {})
		}
	);

	if (!response.ok) throw new ApiClientError(response.status, await readError(response));
	if (response.status === 204) return undefined as Out<ResultOf<K>>;

	return (await response.json()) as Out<ResultOf<K>>;
}
