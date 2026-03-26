// $lib/game/scenes/BootScene.ts
import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    this.load.image('player', '/assets/sprites/player.svg');
    this.load.image('enemy', '/assets/sprites/enemy.svg');
    this.load.image('asteroid', '/assets/sprites/asteroid.svg');
    this.load.image('boss', '/assets/sprites/boss.svg');
    this.load.image('playerBullet', '/assets/sprites/player-bullet.svg');
    this.load.image('enemyBullet', '/assets/sprites/enemy-bullet.svg');
    this.load.image('starfield', '/assets/sprites/starfield.svg');
    this.load.image('powerupShield', '/assets/sprites/powerup-shield.svg');
    this.load.image('powerupDoubleFire', '/assets/sprites/powerup-double-fire.svg');
    this.load.image('powerupDoubleScore', '/assets/sprites/powerup-double-score.svg');
    this.load.audio('bgm', '/assets/audio/bgm_loop.wav');
    this.load.audio('shoot', '/assets/audio/shoot.wav');
    this.load.audio('explosion', '/assets/audio/explosion.wav');
    this.load.audio('hit', '/assets/audio/hit.wav');
    this.load.audio('pickup', '/assets/audio/pickup.wav');
    this.load.audio('enemyShoot', '/assets/audio/enemy_shoot.wav');
    this.load.audio('boss', '/assets/audio/boss_intro.wav');

    // opcional, se existir
    this.load.image('logo', '/assets/visao/logo.png');
  }

  create() {
    const next = this.registry.get('__nextScene') as string | undefined;
    const data = this.registry.get('__nextSceneData');
    this.scene.start(next ?? 'start', data);
  }
}