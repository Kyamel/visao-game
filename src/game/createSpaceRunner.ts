// $lib/game/createSpaceRunner.ts
export type GameHandle = {
  destroy: () => void;
};

export async function createSpaceRunner(container: HTMLElement): Promise<GameHandle> {
  const { default: Phaser } = await import('phaser');
  const { BootScene } = await import('./scenes/BootScene');
  const { StartScene } = await import('./scenes/StartScene');
  const { GameScene } = await import('./scenes/GameScene');
  const { GameOverScene } = await import('./scenes/GameOverScene');
  const { GAME_WIDTH, GAME_HEIGHT } = await import('./config');

  const phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#07111f',
    physics: {
      default: 'arcade',
      arcade: {
        debug: false
      }
    },
    dom: {
      createContainer: true
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [BootScene, StartScene, GameScene, GameOverScene]
  });

  return {
    destroy: () => phaserGame.destroy(true)
  };
}