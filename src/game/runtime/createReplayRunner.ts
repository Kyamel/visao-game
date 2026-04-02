import type { ReplayData } from '../types';
import { createPhaserGame } from './createPhaserGame';
import { ensureGameFontsLoaded } from './loadGameFonts';
import type { ReplayHandle, ReplayHostOptions } from './types';

export async function createReplayRunner(
  container: HTMLElement,
  data: ReplayData,
  options: ReplayHostOptions = {}
): Promise<ReplayHandle> {
  const [
    { default: Phaser },
    { BootScene },
    { ReplayScene },
    { WorldScene },
    { HudScene },
    { PauseScene },
    { GAME_WIDTH, GAME_HEIGHT }
  ] = await Promise.all([
    import('phaser'),
    import('../scenes/BootScene'),
    import('../scenes/ReplayScene'),
    import('../scenes/WorldScene'),
    import('../scenes/HudScene'),
    import('../scenes/PauseScene'),
    import('../config')
  ]);

  await ensureGameFontsLoaded();

  const game = createPhaserGame({
    Phaser,
    parent: container,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    scenes: [BootScene, ReplayScene, WorldScene, HudScene, PauseScene]
  });

  // BootScene lê __nextScene para redirecionar para 'replay' em vez de 'start'
  game.registry.set('__nextScene', 'replay');
  game.registry.set('__nextSceneData', data);
  if (options.assetBaseUrl) {
    game.registry.set('__assetBaseUrl', options.assetBaseUrl);
  }
  if (options.onExit) {
    game.registry.set('__onReplayExit', options.onExit);
  }

  return {
    destroy: () => game.destroy(true),
    refresh: () => {
      game.scale.refresh();
    }
  };
}
