// $lib/game/createSpaceRunner.ts
import { mountSpaceRunner, type GameHandle, type GameHostOptions } from './mountSpaceRunner';

export type { GameHandle, GameHostOptions } from './mountSpaceRunner';

export async function createSpaceRunner(
  container: HTMLElement,
  options: GameHostOptions = {}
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

  return mountSpaceRunner(
    container,
    { Phaser, GAME_WIDTH, GAME_HEIGHT, BootScene, StartScene, GameScene, GameOverScene },
    options
  );
}
