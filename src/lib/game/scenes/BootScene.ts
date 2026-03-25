// $lib/game/scenes/BootScene.ts
import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    this.load.image('player', '/assets/player.svg');
    this.load.image('enemy', '/assets/enemy.svg');
    this.load.image('asteroid', '/assets/asteroid.svg');
    this.load.image('boss', '/assets/boss.svg');
    this.load.image('playerBullet', '/assets/player-bullet.svg');
    this.load.image('enemyBullet', '/assets/enemy-bullet.svg');
    this.load.image('starfield', '/assets/starfield.svg');
    this.load.image('powerupShield', '/assets/powerup-shield.svg');
    this.load.image('powerupDoubleFire', '/assets/powerup-double-fire.svg');
    this.load.image('powerupDoubleScore', '/assets/powerup-double-score.svg');

    this.load.audio('bgm', '/audio/bgm_loop.wav');
    this.load.audio('shoot', '/audio/shoot.wav');
    this.load.audio('explosion', '/audio/explosion.wav');
    this.load.audio('hit', '/audio/hit.wav');
    this.load.audio('pickup', '/audio/pickup.wav');
    this.load.audio('enemyShoot', '/audio/enemy_shoot.wav');
    this.load.audio('boss', '/audio/boss_intro.wav');

    // opcional, se existir
    this.load.image('logo', '/visao/logo.png');
  }

  create() {
    const next = this.registry.get('__nextScene') as string | undefined;
    const data = this.registry.get('__nextSceneData');
    this.scene.start(next ?? 'start', data);
  }
}