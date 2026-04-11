import { describe, expect, it } from 'vitest';
import {
	buildAuthenticatedBestRunKey,
	resolveAuthenticatedBestRunGrouping
} from './ranking-repository';

describe('buildAuthenticatedBestRunKey', () => {
	it('groups authenticated runs by account', () => {
		expect(buildAuthenticatedBestRunKey('player-1', '1.0.0', 'account')).toBe('player-1');
		expect(buildAuthenticatedBestRunKey('player-1', '1.0.1', 'account')).toBe('player-1');
	});

	it('keeps account-only grouping even without explicit version filter', () => {
		expect(resolveAuthenticatedBestRunGrouping()).toBe('account');
		expect(resolveAuthenticatedBestRunGrouping('1.0.0')).toBe('account');
	});
});
