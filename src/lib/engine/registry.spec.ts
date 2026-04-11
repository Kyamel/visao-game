import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from './constants';
import { CURRENT_ENGINE_VERSION } from './current';
import {
	getCurrentEngineDefinition,
	listEngineDefinitions,
	resolveEngineDefinition
} from './registry';

describe('engine registry', () => {
	it('registers the current engine as an explicit versioned module', () => {
		const current = getCurrentEngineDefinition();

		expect(current.engineVersion).toBe(CURRENT_ENGINE_VERSION);
		expect(current.displayName).toContain('v1');
		expect(resolveEngineDefinition(CURRENT_ENGINE_VERSION)).toBe(current);
	});

	it('lists registered definitions and returns null for unknown versions', () => {
		const definitions = listEngineDefinitions();

		expect(definitions.length).toBeGreaterThan(0);
		expect(definitions.some((definition) => definition.engineVersion === ENGINE_VERSION)).toBe(
			true
		);
		expect(definitions.some((definition) => definition.engineVersion === '1.0.1')).toBe(true);
		expect(resolveEngineDefinition('1.0.1')?.displayName).toContain('1.0.1');
		expect(resolveEngineDefinition('999.999.999')).toBeNull();
	});
});
