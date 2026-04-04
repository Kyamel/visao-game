import { describe, expect, it } from 'vitest';
import {
	buildAuthenticatedBestRunKey,
	resolveAuthenticatedBestRunGrouping
} from './ranking-repository';

describe('buildAuthenticatedBestRunKey', () => {
	it('groups by account only for single-version leaderboards', () => {
		expect(buildAuthenticatedBestRunKey('player-1', '1.0.0', 'account')).toBe('player-1');
		expect(buildAuthenticatedBestRunKey('player-1', '1.0.1', 'account')).toBe('player-1');
	});

	it('groups by account and leaderboard version for mixed leaderboards', () => {
		expect(buildAuthenticatedBestRunKey('player-1', '1.0.0', 'account_and_version')).toBe(
			'player-1::1.0.0'
		);
		expect(buildAuthenticatedBestRunKey('player-1', '1.0.1', 'account_and_version')).toBe(
			'player-1::1.0.1'
		);
	});

	it('uses version-aware grouping only when no explicit version filter is active', () => {
		expect(resolveAuthenticatedBestRunGrouping()).toBe('account_and_version');
		expect(resolveAuthenticatedBestRunGrouping('1.0.0')).toBe('account');
	});
});
