import type { GameHostCallbacks } from './types';

export type GameHandle = {
  destroy: () => void;
  restart: () => void;
  pause: () => void;
  resume: () => void;
  refresh: () => void;
};

export type GameHostOptions = GameHostCallbacks & {
  assetBaseUrl?: string;
  offline?: boolean;
};

type SpaceRunnerRuntime = {
  Phaser: typeof import('phaser');
  GAME_WIDTH: number;
  GAME_HEIGHT: number;
  BootScene: abstract new (...args: never[]) => object;
  StartScene: abstract new (...args: never[]) => object;
  GameScene: abstract new (...args: never[]) => object;
  GameOverScene: abstract new (...args: never[]) => object;
};

export function mountSpaceRunner(
  container: HTMLElement,
  runtime: SpaceRunnerRuntime,
  options: GameHostOptions = {}
): GameHandle {
  const { Phaser, GAME_WIDTH, GAME_HEIGHT, BootScene, StartScene, GameScene, GameOverScene } =
    runtime;

  const phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#07111f',
    dom: {
      createContainer: true
    },
    input: {
      mouse: {
        preventDefaultWheel: false
      }
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.NO_CENTER
    },
    scene: [BootScene, StartScene, GameScene, GameOverScene]
  });

  const rendererType =
    phaserGame.renderer?.type === Phaser.WEBGL ? 'webgl'
    : phaserGame.renderer?.type === Phaser.CANVAS ? 'canvas'
    : 'unknown';
  console.info(`[phaser] renderer: ${rendererType}`);

  if (options.onGameOver) {
    phaserGame.registry.set('__hostOnGameOver', options.onGameOver);
  }

  if (options.assetBaseUrl) {
    phaserGame.registry.set('__assetBaseUrl', options.assetBaseUrl);
  }

  if (options.offline) {
    phaserGame.registry.set('__offline', true);
  }

  return {
    destroy: () => phaserGame.destroy(true),
    restart: () => phaserGame.scene.start('game'),
    pause:  () => (phaserGame.registry.get('__hostPause')  as (() => void) | undefined)?.(),
    resume: () => (phaserGame.registry.get('__hostResume') as (() => void) | undefined)?.(),
    refresh: () => {
      phaserGame.scale.refresh();
    }
  };
}
