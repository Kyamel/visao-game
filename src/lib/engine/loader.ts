/**
 * loader.ts — resolves the active engine version for new runs.
 *
 * New runs always use the hard-coded current engine version from `current.ts`.
 */

import { getCurrentEngineDefinition } from './registry';
import type { EngineDefinition } from './definition';
import type { Db } from '$lib/server/db/client';

/**
 * Returns the active {@link EngineDefinition} for new runs.
 * The `db` parameter is accepted for API stability with existing callers.
 */
export async function getActiveEngineDefinition(_db: Db): Promise<EngineDefinition> {
	return getCurrentEngineDefinition();
}
