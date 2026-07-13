import { error, json, isHttpError, isRedirect, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { AuthError } from '$api/auth/errors';
import { readJsonBodyWithinLimit } from '$lib/server/http/request-guards';

/**
 * One endpoint, described once.
 *
 * The same object types the handler, validates the request, and feeds the
 * OpenAPI document — so a schema that disagrees with its implementation does not
 * compile, and the published spec cannot drift from what the server accepts.
 *
 * There is no second router: `+server.ts` re-exports `handler`, and SvelteKit's
 * file-based routing stays the only routing there is. `endpoint.spec.ts` asserts
 * that the two never disagree about a path.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500;

/** 1 MiB. `submit` overrides it; nothing else comes close. */
const DEFAULT_MAX_BODY_BYTES = 1024 * 1024;

type Schema = z.ZodType;
type Infer<T> = T extends Schema ? z.output<T> : undefined;

const RESPONDED = Symbol('responded');

/** A response body plus the status to send it with, still validated by the schema. */
export type Responded<T> = { [RESPONDED]: true; status: number; body: T };

/**
 * For the few endpoints whose status depends on the body — a chunk that was
 * accepted (200) versus rejected (409). The body still goes through the response
 * schema, so the contract guarantee holds regardless of status.
 */
export function respond<T>(status: number, body: T): Responded<T> {
	return { [RESPONDED]: true, status, body };
}

function isResponded(value: unknown): value is Responded<unknown> {
	return typeof value === 'object' && value !== null && RESPONDED in value;
}

export type EndpointInput<Q, P, B> = {
	query: Infer<Q>;
	params: Infer<P>;
	body: Infer<B>;
	event: RequestEvent;
};

export type EndpointSpec<
	Q extends Schema | undefined = undefined,
	P extends Schema | undefined = undefined,
	B extends Schema | undefined = undefined,
	R extends Schema | undefined = undefined,
	M extends HttpMethod = HttpMethod,
	Pa extends string = string
> = {
	method: M;
	/**
	 * Must match the `+server.ts` that re-exports this handler. Kept as a literal
	 * type (via `defineEndpoint`) so the typed client can derive its call tree —
	 * `/api/run/[runId]/status` → `client.api.run(runId).status.$get()` — with no
	 * second copy of the path anywhere.
	 */
	path: Pa;
	tags: string[];
	summary: string;
	description?: string;
	request?: { query?: Q; params?: P; body?: B };
	/** Omit to return a `Response` (a redirect, say) straight from the handler. */
	response?: { schema: R; description: string; status?: 200 | 201 };
	/** Statuses this endpoint answers on purpose, for the document. */
	errors?: Partial<Record<ErrorStatus, string>>;
	maxBodyBytes?: number;
	handler: (
		input: EndpointInput<Q, P, B>
	) => Promise<(R extends Schema ? z.input<R> | Responded<z.input<R>> : never) | Response>;
};

export type Endpoint<
	Q extends Schema | undefined = Schema | undefined,
	P extends Schema | undefined = Schema | undefined,
	B extends Schema | undefined = Schema | undefined,
	R extends Schema | undefined = Schema | undefined,
	M extends HttpMethod = HttpMethod,
	Pa extends string = string
> = {
	spec: EndpointSpec<Q, P, B, R, M, Pa>;
	handler: (event: RequestEvent) => Promise<Response>;
};

/** Any endpoint, with its schemas erased — what the document generator sees. */
export type AnyEndpointSpec = EndpointSpec<
	Schema | undefined,
	Schema | undefined,
	Schema | undefined,
	Schema | undefined
>;

const registered: AnyEndpointSpec[] = [];

/** Everything `src/api/registry.ts` has pulled in. Order is declaration order. */
export function registeredEndpoints(): AnyEndpointSpec[] {
	return [...registered];
}

/**
 * Turns anything the handler layer throws into an HTTP answer.
 *
 * `AuthError` exists because the auth module refuses to know about frameworks;
 * this is the single place that translates it. Everything else already speaks
 * SvelteKit: `error()` and `redirect()` pass straight through.
 */
function toHttpFailure(err: unknown): unknown {
	if (err instanceof z.ZodError) return error(400, 'Invalid input');
	if (err instanceof AuthError) return error(err.status, err.message);
	if (isHttpError(err) || isRedirect(err)) return err;

	console.error(err);
	return error(500, 'Internal server error');
}

export function defineEndpoint<
	Q extends Schema | undefined = undefined,
	P extends Schema | undefined = undefined,
	B extends Schema | undefined = undefined,
	R extends Schema | undefined = undefined,
	M extends HttpMethod = HttpMethod,
	Pa extends string = string
>(spec: EndpointSpec<Q, P, B, R, M, Pa>): Endpoint<Q, P, B, R, M, Pa> {
	registered.push(spec as AnyEndpointSpec);

	const handler = async (event: RequestEvent): Promise<Response> => {
		let result: unknown;

		try {
			const query = spec.request?.query
				? spec.request.query.parse(Object.fromEntries(event.url.searchParams))
				: undefined;

			const params = spec.request?.params ? spec.request.params.parse(event.params) : undefined;

			const body = spec.request?.body
				? spec.request.body.parse(
						await readJsonBodyWithinLimit(
							event.request,
							spec.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES
						)
					)
				: undefined;

			result = await spec.handler({ query, params, body, event } as EndpointInput<Q, P, B>);
		} catch (err) {
			// Everything raised up to here is the request's fault, or the domain's.
			throw toHttpFailure(err);
		}

		if (result instanceof Response) return result;

		const status = isResponded(result) ? result.status : (spec.response?.status ?? 200);
		const payload = isResponded(result) ? result.body : result;

		if (!spec.response?.schema) return json(payload, { status });

		/**
		 * The response goes back through its own schema before it is serialized.
		 * Zod drops keys the contract does not declare, so a handler cannot leak a
		 * field by accident, and the published document becomes a promise the
		 * runtime keeps rather than one the types merely suggest.
		 *
		 * A failure here is a bug on this side of the wire, never the caller's, so
		 * it must not be reported as a 400.
		 */
		const validated = spec.response.schema.safeParse(payload);
		if (!validated.success) {
			console.error(`[api] ${spec.method} ${spec.path} broke its own contract`, validated.error);
			throw error(500, 'Internal server error');
		}

		return json(validated.data, { status });
	};

	return { spec, handler };
}
