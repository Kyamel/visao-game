// $lib/game/createReplayRunner.ts
//
// Cria uma instância Phaser dedicada ao replay.
// Recebe ReplayData do Svelte e passa para ReplayScene via Phaser registry.
// Nenhum acoplamento com a página — a página só chama createReplayRunner(el, data).

import type { ReplayData } from './types';

export type ReplayHandle = {
  destroy: () => void;
  refresh: () => void;
};

export type ReplayHostOptions = {
  assetBaseUrl?: string;
  onExit?: () => void;
};

export async function createReplayRunner(
  container: HTMLElement,
  data: ReplayData,
  options: ReplayHostOptions = {}
): Promise<ReplayHandle> {
  const [
    { default: Phaser },
    { BootScene },
    { ReplayScene },
    { GAME_WIDTH, GAME_HEIGHT }
  ] = await Promise.all([
    import('phaser'),
    import('./scenes/BootScene'),
    import('./scenes/ReplayScene'),
    import('./config')
  ]);

  const phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    backgroundColor: '#07111f',
    input: {
      mouse: {
        preventDefaultWheel: false
      }
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.NO_CENTER,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    scene: [BootScene, ReplayScene]
  });

  const rendererType =
    phaserGame.renderer?.type === Phaser.WEBGL ? 'webgl'
    : phaserGame.renderer?.type === Phaser.CANVAS ? 'canvas'
    : 'unknown';
  console.info(`[phaser] renderer: ${rendererType}`);

  // BootScene lê __nextScene para redirecionar para 'replay' em vez de 'start'
  phaserGame.registry.set('__nextScene', 'replay');
  phaserGame.registry.set('__nextSceneData', data);
  if (options.assetBaseUrl) {
    phaserGame.registry.set('__assetBaseUrl', options.assetBaseUrl);
  }
  if (options.onExit) {
    phaserGame.registry.set('__onReplayExit', options.onExit);
  }

  return {
    destroy: () => phaserGame.destroy(true),
    refresh: () => {
      phaserGame.scale.refresh();
    }
  };
}
