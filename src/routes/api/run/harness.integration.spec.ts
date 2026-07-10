import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:test';
import { callApi } from '$lib/server/testing/call-api';
import { POST as startRun } from './start/+server';

describe('integration harness', () => {
	it('migrates the schema into the test D1 binding', async () => {
		const { results } = await env.D1.prepare(
			"select name from sqlite_master where type='table' order by name"
		).all<{ name: string }>();

		const tables = results.map((row) => row.name);
		expect(tables).toContain('runs');
		expect(tables).toContain('run_input_chunks');
	});

	it('drives a route handler end to end', async () => {
		const res = await callApi<{ runId: string; seed: string; submitToken: string }>(startRun, {
			method: 'POST',
			path: '/api/run/start',
			body: {}
		});

		expect(res.status).toBe(200);
		expect(res.body.runId).toMatch(/^[0-9a-f-]{36}$/);
		expect(res.body.submitToken).toMatch(/^[0-9a-f-]{36}$/);

		const row = await env.D1.prepare('select id, status from runs where id = ?')
			.bind(res.body.runId)
			.first<{ id: string; status: string }>();

		expect(row?.status).toBe('started');
	});
});
