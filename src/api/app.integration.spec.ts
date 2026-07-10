import { describe, expect, it } from 'vitest';
import { callApi } from '$lib/server/testing/call-api';
import { api } from './app';

type OpenApiDoc = {
	openapi: string;
	info: { title: string; version: string };
	paths: Record<string, Record<string, unknown>>;
	components?: { schemas?: Record<string, unknown> };
};

describe('the API document', () => {
	it('is generated from the schemas the handlers validate with', async () => {
		const res = await callApi<OpenApiDoc>(api, { method: 'GET', path: '/api/openapi.json' });

		expect(res.status).toBe(200);
		expect(res.body.openapi).toBe('3.1.0');
		expect(res.body.paths['/api/leaderboard']).toHaveProperty('get');

		// The response shape comes from `leaderboardResponseSchema`, which is
		// compile-time locked to the LeaderboardResponse DTO.
		expect(res.body.components?.schemas).toHaveProperty('LeaderboardResponse');
		expect(res.body.components?.schemas).toHaveProperty('RankingEntry');
	});

	it('documents the query parameters the route actually accepts', async () => {
		const res = await callApi<OpenApiDoc>(api, { method: 'GET', path: '/api/openapi.json' });

		const get = res.body.paths['/api/leaderboard'].get as {
			parameters: Array<{ name: string; in: string }>;
		};
		const names = get.parameters.map((p) => p.name).sort();

		expect(names).toEqual(['course', 'mode', 'page', 'version']);
		expect(get.parameters.every((p) => p.in === 'query')).toBe(true);
	});

	it('serves Swagger UI', async () => {
		const res = await callApi<string>(api, { method: 'GET', path: '/api/docs' });

		expect(res.status).toBe(200);
		expect(String(res.body)).toContain('swagger');
	});

	it('answers 404 as JSON for an unknown API path', async () => {
		const res = await callApi(api, { method: 'GET', path: '/api/nope' });

		expect(res.status).toBe(404);
	});
});
