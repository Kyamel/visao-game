import { describe, expect, it } from 'vitest';
import { describeDevice } from './login-device';

describe('describeDevice', () => {
	it('describes common desktop browsers', () => {
		expect(
			describeDevice(
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/123.0.0.0 Safari/537.36'
			)
		).toBe('Chrome em Windows');
	});

	it('describes common mobile browsers', () => {
		expect(
			describeDevice(
				'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1'
			)
		).toBe('Safari em iOS');
	});

	it('falls back when the user agent is missing', () => {
		expect(describeDevice(undefined)).toBe('navegador desconhecido em sistema desconhecido');
	});
});
