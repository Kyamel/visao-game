import Phaser from 'phaser';
import { BootScene } from '../../../space-runner/src/game/scenes/BootScene';
import { GameScene } from '../../../space-runner/src/game/scenes/GameScene';

export function createSpaceRunner(container: HTMLElement) {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: container,
    width: 420,
    height: 860,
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
  };

  const game = new Phaser.Game(config);
  return game;
}
