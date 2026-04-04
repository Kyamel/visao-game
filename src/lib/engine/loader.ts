/**
 * loader.ts — seleciona a EngineDefinition ativa para novas partidas.
 *
 * A versão ativa é lida do banco de dados (tabela system_settings).
 * Se não houver configuração, usa a versão atual registrada no registry.
 */

import { getCurrentEngineDefinition, resolveEngineDefinition } from './registry';
import type { EngineDefinition } from './definition';
import type { Db } from '$lib/server/db/client';
import { SettingsRepository } from '$lib/server/repositories/settings-repository';

export const ACTIVE_ENGINE_VERSION_KEY = 'active_engine_version';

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

export async function setActiveEngineVersion(db: Db, version: string): Promise<void> {
	const engine = resolveEngineDefinition(version);
	if (!engine) {
		throw new Error(`Engine version not registered: ${version}`);
	}

	await SettingsRepository.set(db, ACTIVE_ENGINE_VERSION_KEY, version);
}
