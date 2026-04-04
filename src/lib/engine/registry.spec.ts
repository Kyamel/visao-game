import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from './v-1.0.0/constants';
import {
	getCurrentEngineDefinition,
	listEngineDefinitions,
	resolveEngineDefinition
} from './registry';

describe('engine registry', () => {
	it('registers the current engine as an explicit versioned module', () => {
		const current = getCurrentEngineDefinition();

		expect(current.engineVersion).toBe(ENGINE_VERSION);
		expect(current.displayName).toContain('v1');
		expect(resolveEngineDefinition(ENGINE_VERSION)).toBe(current);
	});

	it('lists registered definitions and returns null for unknown versions', () => {
		const definitions = listEngineDefinitions();

		expect(definitions.length).toBeGreaterThan(0);
		expect(definitions.some((definition) => definition.engineVersion === ENGINE_VERSION)).toBe(true);
		expect(resolveEngineDefinition('999.999.999')).toBeNull();
	});
});
