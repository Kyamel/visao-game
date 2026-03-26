// $lib/game/createSpaceRunner.ts
import type { GameHostCallbacks } from './types';

export type GameHandle = {
  destroy: () => void;
  restart: () => void;
};

export async function createSpaceRunner(
  container: HTMLElement,
  callbacks: GameHostCallbacks = {}
): Promise<GameHandle> {
  const [
    { default: Phaser },
    { BootScene },
    { StartScene },
    { GameScene },
    { GameOverScene },
    { GAME_WIDTH, GAME_HEIGHT }
  ] = await Promise.all([
    import('phaser'),
    import('./scenes/BootScene'),
    import('./scenes/StartScene'),
    import('./scenes/GameScene'),
    import('./scenes/GameOverScene'),
    import('./config')
  ]);

  const phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#07111f',
    dom: {
      createContainer: true
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.NO_CENTER
    },
    scene: [BootScene, StartScene, GameScene, GameOverScene]
  });

  if (callbacks.onGameOver) {
    phaserGame.registry.set('__hostOnGameOver', callbacks.onGameOver);
  }

  return {
    destroy: () => phaserGame.destroy(true),
    restart: () => phaserGame.scene.start('game')
  };
}
