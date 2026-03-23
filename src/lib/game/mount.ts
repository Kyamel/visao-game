import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { GAME_HEIGHT, GAME_WIDTH } from './config';

export function mountVisaoGame(target: HTMLElement) {
  const id = `game-${crypto.randomUUID()}`;
  target.id = id;

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: id,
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
    scene: [BootScene, GameScene]
  });

  return () => {
    game.destroy(true);
    target.innerHTML = '';
  };
}
