// Phaser is client-only — dynamic import avoids SSR load

export type GameCallbacks = {
  onGameOver: (score: number, duration: number) => void;
};

export type GameHandle = {
  /** Begin gameplay (called after start overlay) */
  start: () => void;
  /** Restart from game-over without re-showing the start overlay */
  restart: () => void;
  destroy: () => void;
};

export async function createSpaceRunner(
  container: HTMLElement,
  callbacks: GameCallbacks
): Promise<GameHandle> {
  const { default: Phaser } = await import('phaser');
  const { BootScene } = await import('./scenes/BootScene');
  const { GameScene } = await import('./scenes/GameScene');

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: container,
    width: 420,
    height: 860,
    backgroundColor: '#07111f',
    physics: { default: 'arcade', arcade: { debug: false } },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [BootScene, GameScene]
  };

  const phaserGame = new Phaser.Game(config);

  // Store callbacks in registry so GameScene can read them
  phaserGame.events.once(Phaser.Core.Events.READY, () => {
    phaserGame.registry.set('onGameOver', callbacks.onGameOver);
  });

  type GameSceneInstance = InstanceType<typeof GameScene>;
  const getGameScene = (): GameSceneInstance | null =>
    phaserGame.scene.getScene('game') as GameSceneInstance | null;

  return {
    start: () => getGameScene()?.begin(),
    restart: () => {
      phaserGame.registry.set('autoStart', true);
      getGameScene()?.scene.restart();
    },
    destroy: () => phaserGame.destroy(true)
  };
}
