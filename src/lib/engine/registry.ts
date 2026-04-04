import { engineV1Definition } from './versions/v1';
import type { EngineDefinition } from './definition';

const registeredEngines = [engineV1Definition] as const;
const CURRENT_ENGINE_VERSION = engineV1Definition.engineVersion;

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

export function listEngineDefinitions(): EngineDefinition[] {
	return [...registeredEngines];
}

export function getCurrentEngineDefinition(): EngineDefinition {
	const current = engines.get(CURRENT_ENGINE_VERSION);
	if (!current) {
		throw new Error(`Current engine version is not registered: ${CURRENT_ENGINE_VERSION}`);
	}

	return current;
}

export function resolveEngineDefinition(engineVersion: string): EngineDefinition | null {
	return engines.get(engineVersion) ?? null;
}
