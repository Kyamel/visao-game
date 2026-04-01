// $lib/game/scenes/BootScene.ts
import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    const assetUrl = (path: string) => this.resolveAssetUrl(path);

    this.load.svg('player_0', assetUrl('sprites/animations/player/player_0.svg'));
    this.load.svg('player_1', assetUrl('sprites/animations/player/player_1.svg'));
    this.load.svg('player_2', assetUrl('sprites/animations/player/player_2.svg'));
    this.load.svg('player_3', assetUrl('sprites/animations/player/player_3.svg'));
    this.load.svg('player_moving_h', assetUrl('sprites/player_moving_h.svg'));

    this.load.svg('enemy_0', assetUrl('sprites/animations/enemy/enemy_0.svg'));
    this.load.svg('enemy_1', assetUrl('sprites/animations/enemy/enemy_1.svg'));
    this.load.svg('enemy_2', assetUrl('sprites/animations/enemy/enemy_2.svg'));
    this.load.svg('enemy_3', assetUrl('sprites/animations/enemy/enemy_3.svg'));

    this.load.svg('asteroid', assetUrl('sprites/asteroid.svg'));
    this.load.svg('meteor_0', assetUrl('sprites/animations/meterous/meteor_0.svg'));
    this.load.svg('meteor_1', assetUrl('sprites/animations/meterous/meteor_1.svg'));
    this.load.svg('meteor_2', assetUrl('sprites/animations/meterous/meteor_2.svg'));
    this.load.svg('meteor_3', assetUrl('sprites/animations/meterous/meteor_3.svg'));

    this.load.svg('boss1', assetUrl('sprites/b1.svg'));
    this.load.svg('boss2', assetUrl('sprites/b2.svg'));
    this.load.svg('boss3', assetUrl('sprites/b3.svg'));
    this.load.svg('boss4', assetUrl('sprites/b4.svg'));

    this.load.svg('playerBullet', assetUrl('sprites/player-bullet.svg'));
    this.load.svg('enemyBullet', assetUrl('sprites/enemy-bullet.svg'));
    this.load.svg('enemyBulletFast', assetUrl('sprites/enemy-bullet-fast.svg'));

    this.load.svg('starfield', assetUrl('sprites/starfield.svg'));
    this.load.svg('joystick', assetUrl('sprites/joystick.svg'));

    this.load.svg('powerupShield', assetUrl('sprites/powerup-shield.svg'));
    this.load.svg('powerupDoubleFire', assetUrl('sprites/powerup-double-fire.svg'));
    this.load.svg('powerupDoubleScore', assetUrl('sprites/powerup-double-score.svg'));

    // this.load.audio('bgm', assetUrl('audio/bgm_loop.wav'))
    this.load.audio('bgm', assetUrl('audio/bg_synthwave_city_loop.mp3'));
    this.load.audio('shoot', assetUrl('audio/shoot.wav'));
    this.load.audio('explosion', assetUrl('audio/explosion.wav'));
    this.load.audio('hit', assetUrl('audio/hit.wav'));
    this.load.audio('pickup', assetUrl('audio/pickup.wav'));
    this.load.audio('enemyShoot', assetUrl('audio/enemy_shoot.wav'));
    this.load.audio('enemyShootFast', assetUrl('audio/enemy_shoot_fast.wav'));
    this.load.audio('meteorHit', assetUrl('audio/meteor_hit.wav'));
    this.load.audio('meteorExplode', assetUrl('audio/meteor_explode.wav'));
    this.load.audio('boss', assetUrl('audio/boss_intro.wav'));

    // opcional, se existir
    this.load.image('logo', assetUrl('visao/logo.png'));
  }

  create() {
    const next = this.registry.get('__nextScene') as string | undefined;
    const data = this.registry.get('__nextSceneData');
    this.scene.start(next ?? 'start', data);
  }

  private resolveAssetUrl(path: string) {
    const configuredBase = this.registry.get('__assetBaseUrl') as string | undefined;
    const fallbackBase = new URL('/assets/', window.location.origin).toString();
    const baseUrl = configuredBase ?? fallbackBase;

    return new URL(path, baseUrl).toString();
  }
}
