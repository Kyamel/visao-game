import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene';
import { GameScene } from './game/scenes/GameScene';
const gameWidth = 420;
const gameHeight = 860;
const phaserGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: gameWidth,
    height: gameHeight,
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
export default phaserGame;
