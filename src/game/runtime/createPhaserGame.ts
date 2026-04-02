type CreatePhaserGameOptions = {
  Phaser: typeof import('phaser');
  parent: HTMLElement;
  width: number;
  height: number;
  scenes: Array<import('phaser').Types.Scenes.SceneType>;
  domContainer?: boolean;
  registry?: Record<string, unknown>;
};

export function createPhaserGame({
  Phaser,
  parent,
  width,
  height,
  scenes,
  domContainer = false,
  registry = {}
}: CreatePhaserGameOptions) {
  const pixelRatio =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  const config: Phaser.Types.Core.GameConfig & { resolution?: number } = {
    type: Phaser.AUTO,
    parent,
    width,
    height,
    resolution: pixelRatio,
    backgroundColor: '#07111f',
    dom: domContainer
      ? {
          createContainer: true
        }
      : undefined,
    input: {
      mouse: {
        preventDefaultWheel: false
      }
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.NO_CENTER,
      width,
      height
    },
    scene: scenes
  };

  const game = new Phaser.Game(config);

  const rendererType =
    game.renderer?.type === Phaser.WEBGL ? 'webgl'
    : game.renderer?.type === Phaser.CANVAS ? 'canvas'
    : 'unknown';
  console.info(`[phaser] renderer: ${rendererType}`);

  for (const [key, value] of Object.entries(registry)) {
    game.registry.set(key, value);
  }

  return game;
}
