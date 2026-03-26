// Re-exporta os tipos canônicos da engine compartilhada.
// Imports no servidor devem usar '$lib/engine/types' diretamente sempre que possível.
export type {
	InputFrame,
	SimulationResult,
	RunContext,
	EngineConfig,
	WorldState,
	EngineFrame,
	EngineEvent,
	EndReason
} from '$lib/engine/types';

export { ENGINE_VERSION, TICK_RATE, WORLD_W, WORLD_H, PLAYER_LIVES } from '$lib/engine/constants';
