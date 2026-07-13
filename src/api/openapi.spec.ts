import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from './openapi';
import { api } from './registry';

type Operation = {
	parameters?: Array<{ name: string; in: string; required: boolean }>;
	requestBody?: unknown;
	responses: Record<string, unknown>;
};

const doc = buildOpenApiDocument('1.2.3') as {
	openapi: string;
	info: { version: string };
	paths: Record<string, Record<string, Operation>>;
	components: { schemas: Record<string, unknown> };
};

describe('the OpenAPI document', () => {
	it('describes every registered endpoint and nothing else', () => {
		const described = Object.entries(doc.paths).flatMap(([path, operations]) =>
			Object.keys(operations).map((method) => `${method.toUpperCase()} ${path}`)
		);

		// SvelteKit spells parameters `[id]`; OpenAPI spells them `{id}`.
		const expected = Object.values(api).map(
			({ spec }) => `${spec.method} ${spec.path.replace(/\[([^\]]+)\]/g, '{$1}')}`
		);

		expect(described.sort()).toEqual(expected.sort());
	});

	it('takes its schemas from the ones the handlers validate with', () => {
		expect(doc.components.schemas).toHaveProperty('LeaderboardResponse');
		expect(doc.components.schemas).toHaveProperty('RankingEntry');
		expect(doc.components.schemas).toHaveProperty('Player');
	});

	it('references named schemas instead of inlining copies of them', () => {
		const response = doc.paths['/api/leaderboard'].get.responses['200'] as {
			content: { 'application/json': { schema: { $ref?: string } } };
		};

		expect(response.content['application/json'].schema.$ref).toBe(
			'#/components/schemas/LeaderboardResponse'
		);
	});

	it('documents the query parameters the leaderboard actually accepts', () => {
		const names = doc.paths['/api/leaderboard'].get.parameters?.map((p) => p.name).sort();

		expect(names).toEqual(['course', 'mode', 'month', 'page', 'version']);
		expect(doc.paths['/api/leaderboard'].get.parameters?.every((p) => p.in === 'query')).toBe(true);
	});

	it('marks a path parameter as required', () => {
		const operation = doc.paths['/api/auth/sessions/{sessionId}'].delete;
		const parameter = operation.parameters?.find((p) => p.name === 'sessionId');

		expect(parameter).toMatchObject({ in: 'path', required: true });
	});

	it('describes a request body only where one is read', () => {
		expect(doc.paths['/api/auth/login'].post.requestBody).toBeDefined();
		expect(doc.paths['/api/auth/session'].get.requestBody).toBeUndefined();
	});

	it('documents the error statuses each endpoint answers on purpose', () => {
		expect(Object.keys(doc.paths['/api/auth/login'].post.responses).sort()).toEqual([
			'200',
			'401',
			'429'
		]);
	});

	it('carries the app version', () => {
		expect(doc.openapi).toBe('3.1.0');
		expect(doc.info.version).toBe('1.2.3');
	});
});
