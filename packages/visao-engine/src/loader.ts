/**
 * loader.ts — resolves the active engine version for new runs.
 *
 * New runs always use the hard-coded current engine version from `current.ts`.
 */

import { getCurrentEngineDefinition } from './registry';
import type { EngineDefinition } from './definition';

/** Returns the active {@link EngineDefinition} for new runs. */
export function getActiveEngineDefinition(): EngineDefinition {
	return getCurrentEngineDefinition();
}
