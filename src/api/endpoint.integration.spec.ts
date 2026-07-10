import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { error } from '@sveltejs/kit';
import { AuthError } from '$api/auth/errors';
import { defineEndpoint } from './endpoint';
import { callApi } from '$lib/server/testing/call-api';

/**
 * `defineEndpoint` is the one thing every route depends on, so its edges are
 * tested directly rather than through whichever route happens to hit them.
 */

const leaky = defineEndpoint({
	method: 'GET',
	path: '/test/leaky',
	tags: ['Test'],
	summary: 'Returns more than it declares',
	response: { schema: z.object({ safe: z.string() }), description: 'Only `safe`.' },
	async handler() {
		// TypeScript does not flag the excess property here — which is exactly why
		// the wrapper has to strip it at runtime.
		return { safe: 'ok', passwordHash: 'secret' } as { safe: string };
	}
});

const broken = defineEndpoint({
	method: 'GET',
	path: '/test/broken',
	tags: ['Test'],
	summary: 'Returns the wrong type',
	response: { schema: z.object({ count: z.number() }), description: 'A count.' },
	async handler() {
		return { count: 'not a number' } as unknown as { count: number };
	}
});

const validated = defineEndpoint({
	method: 'POST',
	path: '/test/validated',
	tags: ['Test'],
	summary: 'Validates its body',
	request: { body: z.object({ name: z.string().min(3) }) },
	response: { schema: z.object({ name: z.string() }), description: 'Echo.' },
	async handler({ body }) {
		return { name: body.name };
	}
});

const domainFailure = defineEndpoint({
	method: 'GET',
	path: '/test/domain',
	tags: ['Test'],
	summary: 'Throws an AuthError',
	response: { schema: z.object({ ok: z.boolean() }), description: 'Never reached.' },
	async handler() {
		throw new AuthError(403, 'Nao autorizado.', 'nope');
	}
});

const kitFailure = defineEndpoint({
	method: 'GET',
	path: '/test/kit',
	tags: ['Test'],
	summary: 'Throws a SvelteKit error',
	response: { schema: z.object({ ok: z.boolean() }), description: 'Never reached.' },
	async handler() {
		throw error(404, 'Nao encontrado.');
	}
});

describe('defineEndpoint', () => {
	it('strips a field the response contract does not declare', async () => {
		// Otherwise any handler could leak a column by returning a row verbatim.
		const res = await callApi<Record<string, unknown>>(leaky.handler, {
			method: 'GET',
			path: '/test/leaky'
		});

		expect(res.body).toEqual({ safe: 'ok' });
		expect(res.body).not.toHaveProperty('passwordHash');
	});

	it('answers 500, not 400, when the handler breaks its own contract', async () => {
		// The caller did nothing wrong; blaming them would be a lie.
		const res = await callApi(broken.handler, { method: 'GET', path: '/test/broken' });

		expect(res.status).toBe(500);
	});

	it('rejects a body the request contract refuses', async () => {
		const res = await callApi(validated.handler, {
			method: 'POST',
			path: '/test/validated',
			body: { name: 'ab' }
		});

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ message: 'Invalid input' });
	});

	it('accepts a body the request contract allows', async () => {
		const res = await callApi<{ name: string }>(validated.handler, {
			method: 'POST',
			path: '/test/validated',
			body: { name: 'abc' }
		});

		expect(res.status).toBe(200);
		expect(res.body).toEqual({ name: 'abc' });
	});

	it('maps the auth module`s framework-free error onto HTTP', async () => {
		const res = await callApi(domainFailure.handler, { method: 'GET', path: '/test/domain' });

		expect(res.status).toBe(403);
		expect(res.body).toMatchObject({ message: 'Nao autorizado.' });
	});

	it('lets a SvelteKit error through untouched', async () => {
		const res = await callApi(kitFailure.handler, { method: 'GET', path: '/test/kit' });

		expect(res.status).toBe(404);
		expect(res.body).toMatchObject({ message: 'Nao encontrado.' });
	});
});
