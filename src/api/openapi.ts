import { z } from 'zod';
import { registeredEndpoints, type AnyEndpointSpec } from './endpoint';

/**
 * The OpenAPI document, generated from the very schemas the handlers validate
 * with. Nothing here is written by hand, so nothing here can be stale.
 */

/** Schemas that get a name in `components/schemas` and are referenced by `$ref`. */
export const apiSchemas = z.registry<{ id: string }>();

/** Names a schema so the document references it instead of inlining a copy. */
export function named<T extends z.ZodType>(schema: T, id: string): T {
	apiSchemas.add(schema, { id });
	return schema;
}

/** Declared before the operation builder that reads it, or it is undefined at import. */
export const errorResponseSchema = named(z.object({ message: z.string() }), 'ErrorResponse');

const REF_PREFIX = '#/components/schemas/';

type JsonSchema = Record<string, unknown>;

function inline(schema: z.ZodType): JsonSchema {
	const generated = z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'output' }) as JsonSchema;
	delete generated.$schema;
	return generated;
}

/** A `$ref` for a named schema, otherwise the schema spelled out. */
function refOrInline(schema: z.ZodType): JsonSchema {
	const meta = apiSchemas.get(schema);
	return meta ? { $ref: `${REF_PREFIX}${meta.id}` } : inline(schema);
}

/** SvelteKit writes `/api/run/[runId]`; OpenAPI wants `/api/run/{runId}`. */
function toOpenApiPath(path: string): string {
	return path.replace(/\[([^\]]+)\]/g, '{$1}');
}

function queryParameters(schema: z.ZodType): JsonSchema[] {
	const object = inline(schema);
	const properties = (object.properties ?? {}) as Record<string, JsonSchema>;
	const required = new Set((object.required ?? []) as string[]);

	return Object.entries(properties).map(([name, definition]) => ({
		name,
		in: 'query',
		required: required.has(name),
		schema: definition,
		...(typeof definition.description === 'string' ? { description: definition.description } : {})
	}));
}

function pathParameters(schema: z.ZodType): JsonSchema[] {
	const object = inline(schema);
	const properties = (object.properties ?? {}) as Record<string, JsonSchema>;

	return Object.entries(properties).map(([name, definition]) => ({
		name,
		in: 'path',
		required: true,
		schema: definition
	}));
}

function jsonContent(schema: z.ZodType) {
	return { 'application/json': { schema: refOrInline(schema) } };
}

function operationFor(spec: AnyEndpointSpec): JsonSchema {
	const parameters = [
		...(spec.request?.query ? queryParameters(spec.request.query) : []),
		...(spec.request?.params ? pathParameters(spec.request.params) : [])
	];

	const responses: Record<string, JsonSchema> = {};

	if (spec.response?.schema) {
		responses[String(spec.response.status ?? 200)] = {
			description: spec.response.description,
			content: jsonContent(spec.response.schema)
		};
	} else {
		// No declared body: the handler answers with a `Response` of its own, and
		// the only endpoint doing that today is the email-confirmation redirect.
		responses['302'] = { description: 'Redirect.' };
	}

	for (const [status, description] of Object.entries(spec.errors ?? {})) {
		responses[status] = {
			description,
			content: jsonContent(errorResponseSchema)
		};
	}

	return {
		tags: spec.tags,
		summary: spec.summary,
		...(spec.description ? { description: spec.description } : {}),
		...(parameters.length ? { parameters } : {}),
		...(spec.request?.body
			? { requestBody: { required: true, content: jsonContent(spec.request.body) } }
			: {}),
		responses
	};
}

export function buildOpenApiDocument(version: string): JsonSchema {
	const paths: Record<string, JsonSchema> = {};

	for (const spec of registeredEndpoints()) {
		const path = toOpenApiPath(spec.path);
		paths[path] ??= {};
		(paths[path] as JsonSchema)[spec.method.toLowerCase()] = operationFor(spec);
	}

	const { schemas } = z.toJSONSchema(apiSchemas, {
		target: 'openapi-3.0',
		io: 'output',
		uri: (id) => `${REF_PREFIX}${id}`
	}) as { schemas: Record<string, JsonSchema> };

	for (const schema of Object.values(schemas)) delete schema.$id;

	return {
		openapi: '3.1.0',
		info: {
			title: 'Visão Júnior Challenge API',
			version,
			description:
				'Deterministic run validation, leaderboards and accounts. The client is never authoritative over a score.'
		},
		paths,
		components: { schemas }
	};
}
