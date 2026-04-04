/**
 * loader.ts — resolves the active engine version for new runs.
 *
 * The active version is stored in the `system_settings` DB table under
 * the key {@link ACTIVE_ENGINE_VERSION_KEY}. Falls back to the hard-coded
 * current version if no setting is found or if the stored version is invalid.
 *
 * Use the admin endpoint (`/api/admin/engine-version`) or the admin UI
 * (`/admin/engine`) to change the active version at runtime without a deploy.
 */

import { getCurrentEngineDefinition, resolveEngineDefinition } from './registry';
import type { EngineDefinition } from './definition';
import type { Db } from '$lib/server/db/client';
import { SettingsRepository } from '$lib/server/repositories/settings-repository';

export const ACTIVE_ENGINE_VERSION_KEY = 'active_engine_version';

/**
 * Returns the active {@link EngineDefinition} for new runs.
 * Reads the configured version from the database; falls back to
 * {@link getCurrentEngineDefinition} if absent or unrecognized.
 */
export async function getActiveEngineDefinition(db: Db): Promise<EngineDefinition> {
	const version = await SettingsRepository.get(db, ACTIVE_ENGINE_VERSION_KEY);
	if (!version) {
		return getCurrentEngineDefinition();
	}

	const engine = resolveEngineDefinition(version);
	if (!engine) {
		// Versão salva inválida — cai no fallback seguro
		return getCurrentEngineDefinition();
	}

	return engine;
}

/**
 * Persists a new active engine version to the database.
 * @throws if `version` is not registered in the engine registry.
 */
export async function setActiveEngineVersion(db: Db, version: string): Promise<void> {
	const engine = resolveEngineDefinition(version);
	if (!engine) {
		throw new Error(`Engine version not registered: ${version}`);
	}

	await SettingsRepository.set(db, ACTIVE_ENGINE_VERSION_KEY, version);
}
