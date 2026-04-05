import type { ReplayData } from '../types';
import { createPhaserGame } from './createPhaserGame';
import { ensureGameFontsLoaded } from './loadGameFonts';
import type { ReplayHandle, ReplayHostOptions } from './types';
import { TICK_RATE } from '$lib/engine/constants';
import type { ReplayScene } from '../scenes/ReplayScene';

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

  const finalTick = data.finalTick;
  const tickRate = data.config?.tickRate ?? TICK_RATE;

  // Callback de tick: a ReplayScene escreve aqui a cada frame
  game.registry.set('__replayTickCb', null);

  let tickCb: ((tick: number) => void) | null = null;
  game.registry.set('__replayTickCb', (tick: number) => tickCb?.(tick));

  const getScene = () => game.scene.getScene('replay') as ReplayScene | null;

  return {
    destroy: () => game.destroy(true),
    refresh: () => game.scale.refresh(),
    seekToTick: (tick) => getScene()?.seekToTick(tick),
    skipSeconds: (seconds) => {
      const current = getScene()?.getCurrentTick() ?? 0;
      const target = current + Math.round(seconds * tickRate);
      getScene()?.seekToTick(Math.max(0, Math.min(target, finalTick)));
    },
    pause: () => getScene()?.setReplayPaused(true),
    resume: () => getScene()?.setReplayPaused(false),
    getIsPaused: () => getScene()?.getIsPaused() ?? false,
    getCurrentTick: () => getScene()?.getCurrentTick() ?? 0,
    getFinalTick: () => finalTick,
    getTickRate: () => tickRate,
    onTickUpdate: (cb) => {
      tickCb = cb;
      return () => {
        if (tickCb === cb) tickCb = null;
      };
    }
  };
}
