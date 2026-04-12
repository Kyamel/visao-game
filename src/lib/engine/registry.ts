/**
 * registry.ts — central registry of all available engine versions.
 *
 * Add a new version by importing its definition and appending it to
 * `registeredEngines`. The rest of the system picks it up automatically.
 */

import { engineV1Definition } from './v-1.0.0';
import { engineV1_0_1Definition } from './v-1.0.1';
import { engineV1_1_0Definition } from './v-1.1.0';
import { engineV1_2_0Definition } from './v-1.2.0';
import { engineV1_2_1Definition } from './v-1.2.1';
import { engineV1_2_2Definition } from './v-1.2.2';
import { eraseEngineCheckpointType, type EngineDefinition } from './definition';
import { CURRENT_ENGINE_VERSION } from './current';

const registeredEngines = [
	eraseEngineCheckpointType(engineV1Definition),
	eraseEngineCheckpointType(engineV1_0_1Definition),
	eraseEngineCheckpointType(engineV1_1_0Definition),
	eraseEngineCheckpointType(engineV1_2_0Definition),
	eraseEngineCheckpointType(engineV1_2_1Definition),
	eraseEngineCheckpointType(engineV1_2_2Definition)
] as const;

function buildEngineMap(definitions: readonly EngineDefinition[]): Map<string, EngineDefinition> {
	const map = new Map<string, EngineDefinition>();

	for (const definition of definitions) {
		if (map.has(definition.engineVersion)) {
			throw new Error(`Duplicate engine version registration: ${definition.engineVersion}`);
		}

		map.set(definition.engineVersion, definition);
	}

	return map;
}

const engines = buildEngineMap(registeredEngines);

export type { EngineDefinition } from './definition';
export type { EngineSession } from './session';
export type { ReplaySession } from './replay';

/** Returns all registered engine definitions in registration order. */
export function listEngineDefinitions(): EngineDefinition[] {
	return [...registeredEngines];
}

/**
 * Returns the definition for the hard-coded current engine version.
 * Throws if the version is somehow not found in the registry (misconfiguration).
 */
export function getCurrentEngineDefinition(): EngineDefinition {
	const current = engines.get(CURRENT_ENGINE_VERSION);
	if (!current) {
		throw new Error(`Current engine version is not registered: ${CURRENT_ENGINE_VERSION}`);
	}

	return current;
}

/** Returns the definition for the given version string, or null if unknown. */
export function resolveEngineDefinition(engineVersion: string): EngineDefinition | null {
	return engines.get(engineVersion) ?? null;
}
