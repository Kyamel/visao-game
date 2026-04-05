import { describe, expect, it } from 'vitest';
import { readJsonBodyWithinLimit } from './request-guards';

describe('readJsonBodyWithinLimit', () => {
	it('parses JSON bodies within the configured limit', async () => {
		const request = new Request('https://example.com/api/test', {
			method: 'POST',
			body: JSON.stringify({ ok: true })
		});

		await expect(readJsonBodyWithinLimit(request, 1024)).resolves.toEqual({ ok: true });
	});

	it('rejects payloads larger than the byte limit', async () => {
		const request = new Request('https://example.com/api/test', {
			method: 'POST',
			body: JSON.stringify({ payload: 'x'.repeat(64) })
		});

		await expect(readJsonBodyWithinLimit(request, 16)).rejects.toMatchObject({ status: 413 });
	});

	it('rejects invalid JSON payloads', async () => {
		const request = new Request('https://example.com/api/test', {
			method: 'POST',
			body: '{"broken":'
		});

		await expect(readJsonBodyWithinLimit(request, 1024)).rejects.toMatchObject({ status: 400 });
	});
});
