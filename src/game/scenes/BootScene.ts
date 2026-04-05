// $lib/game/scenes/BootScene.ts
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { AudioKey, ImageKey, TextureKey } from '../enums';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    const assetUrl = (path: string) => this.resolveAssetUrl(path);
    this.createLoadingUi();

    this.load.svg(TextureKey.Player0, assetUrl('sprites/animations/player/player_0.svg'));
    this.load.svg(TextureKey.Player1, assetUrl('sprites/animations/player/player_1.svg'));
    this.load.svg(TextureKey.Player2, assetUrl('sprites/animations/player/player_2.svg'));
    this.load.svg(TextureKey.Player3, assetUrl('sprites/animations/player/player_3.svg'));
    this.load.svg(TextureKey.PlayerMovingH, assetUrl('sprites/player_moving_h.svg'));

    this.load.svg(TextureKey.Fighter0, assetUrl('sprites/animations/fighter/fighter_0.svg'));
    this.load.svg(TextureKey.Fighter1, assetUrl('sprites/animations/fighter/fighter_1.svg'));
    this.load.svg(TextureKey.Fighter2, assetUrl('sprites/animations/fighter/fighter_2.svg'));
    this.load.svg(TextureKey.Fighter3, assetUrl('sprites/animations/fighter/fighter_3.svg'));

    this.load.svg(TextureKey.Ghost0, assetUrl('sprites/animations/ghost/ghost_0.svg'));
    this.load.svg(TextureKey.Ghost1, assetUrl('sprites/animations/ghost/ghost_1.svg'));
    this.load.svg(TextureKey.Ghost2, assetUrl('sprites/animations/ghost/ghost_2.svg'));
    this.load.svg(TextureKey.Ghost3, assetUrl('sprites/animations/ghost/ghost_3.svg'));
    this.load.svg(TextureKey.GhostSpecial1, assetUrl('sprites/animations/ghost_special/1.svg'));
    this.load.svg(TextureKey.GhostSpecial2, assetUrl('sprites/animations/ghost_special/2.svg'));
    this.load.svg(TextureKey.GhostSpecial3, assetUrl('sprites/animations/ghost_special/3.svg'));
    this.load.svg(TextureKey.GhostSpecial4, assetUrl('sprites/animations/ghost_special/4.svg'));
    this.load.svg(TextureKey.GhostSpecial5, assetUrl('sprites/animations/ghost_special/5.svg'));
    this.load.svg(TextureKey.GhostSpecial6, assetUrl('sprites/animations/ghost_special/6.svg'));
    this.load.svg(TextureKey.GhostSpecial7, assetUrl('sprites/animations/ghost_special/7.svg'));
    this.load.svg(TextureKey.GhostSpecial8, assetUrl('sprites/animations/ghost_special/8.svg'));
    this.load.svg(TextureKey.GhostSpecial9, assetUrl('sprites/animations/ghost_special/9.svg'));
    this.load.svg(TextureKey.GhostSpecial10, assetUrl('sprites/animations/ghost_special/10.svg'));

    
    this.load.svg(TextureKey.Asteroid0, assetUrl('sprites/animations/asteroid/asteroid_0.svg'));
    this.load.svg(TextureKey.Asteroid1, assetUrl('sprites/animations/asteroid/asteroid_1.svg'));
    this.load.svg(TextureKey.Asteroid2, assetUrl('sprites/animations/asteroid/asteroid_2.svg'));
    this.load.svg(TextureKey.Asteroid3, assetUrl('sprites/animations/asteroid/asteroid_3.svg'));
    this.load.svg(TextureKey.GoldenAsteroid0, assetUrl('sprites/animations/golden_asteroid/golden_asteroid_0.svg'));
    this.load.svg(TextureKey.GoldenAsteroid1, assetUrl('sprites/animations/golden_asteroid/golden_asteroid_1.svg'));
    this.load.svg(TextureKey.GoldenAsteroid2, assetUrl('sprites/animations/golden_asteroid/golden_asteroid_2.svg'));
    this.load.svg(TextureKey.GoldenAsteroid3, assetUrl('sprites/animations/golden_asteroid/golden_asteroid_3.svg'));
    this.load.svg(TextureKey.Kamikaze, assetUrl('sprites/kamikaze.svg'));

    this.load.svg(TextureKey.Boss1, assetUrl('sprites/b1.svg'));
    this.load.svg(TextureKey.Boss2, assetUrl('sprites/b2.svg'));
    this.load.svg(TextureKey.Boss3, assetUrl('sprites/b3.svg'));
    this.load.svg(TextureKey.Boss4, assetUrl('sprites/b4.svg'));

    this.load.svg(TextureKey.PlayerBullet, assetUrl('sprites/player-bullet.svg'));
    this.load.svg(TextureKey.EnemyBullet, assetUrl('sprites/enemy-bullet.svg'));
    this.load.svg(TextureKey.EnemyBulletFast, assetUrl('sprites/enemy-bullet-fast.svg'));

    this.load.svg(TextureKey.Starfield, assetUrl('sprites/starfield.svg'));
    this.load.svg(TextureKey.SkyPatternBoss, assetUrl('sprites/sky-pattern-boss.svg'));
    this.load.svg(TextureKey.Joystick, assetUrl('sprites/joystick.svg'));

    this.load.svg(TextureKey.PowerupShield, assetUrl('sprites/powerup-shield.svg'));
    this.load.svg(TextureKey.PowerupTripleShot, assetUrl('sprites/powerup-triple-shot.svg'));
    this.load.svg(TextureKey.PowerupTripleScore, assetUrl('sprites/powerup-triple-score.svg'));
    this.load.svg(TextureKey.PowerupFiveShot, assetUrl('sprites/powerup-five-shot.svg'));
    this.load.svg(TextureKey.PowerupTornado, assetUrl('sprites/powerup-tornado.svg'));
    this.load.svg(TextureKey.KamikazeWarning, assetUrl('sprites/kamikaze-warning.svg'));
    this.load.svg(TextureKey.KamikazeExplosion, assetUrl('sprites/kamikaze-explosion.svg'));

    // this.load.audio('bgm', assetUrl('audio/bgm_loop.wav'))
    this.load.audio(AudioKey.Bgm, assetUrl('audio/bg_synthwave_city_loop.mp3'));
    this.load.audio(AudioKey.BossBgm, assetUrl('audio/chop_suey.mp3'));
    this.load.audio(AudioKey.Shoot, assetUrl('audio/shoot.wav'));
    this.load.audio(AudioKey.Explosion, assetUrl('audio/explosion.wav'));
    this.load.audio(AudioKey.Hit, assetUrl('audio/hit.wav'));
    this.load.audio(AudioKey.Pickup, assetUrl('audio/pickup.wav'));
    this.load.audio(AudioKey.EnemyShoot, assetUrl('audio/enemy_shoot.wav'));
    this.load.audio(AudioKey.EnemyShootFast, assetUrl('audio/enemy_shoot_fast.wav'));
    this.load.audio(AudioKey.MeteorHit, assetUrl('audio/asteroid_hit.wav'));
    this.load.audio(AudioKey.MeteorExplode, assetUrl('audio/asteroid_explode.wav'));
    this.load.audio(AudioKey.BossIntro, assetUrl('audio/boss_intro.wav'));
    this.load.audio(AudioKey.GhostSonar, assetUrl('audio/sonarpingaudio.mp3'));
    this.load.audio(AudioKey.KamikazeSiren, assetUrl('audio/kamikaze_siren.wav'));
    this.load.audio(AudioKey.KamikazeFlyby, assetUrl('audio/kamikaze_flyby.wav'));
    this.load.audio(AudioKey.KamikazeExplode, assetUrl('audio/kamikaze_explode.wav'));
    this.load.audio(AudioKey.DestroyerSummon, assetUrl('audio/8-bit-explosion-low-resonant.mp3'));
    this.load.audio(AudioKey.RailgunCharge, assetUrl('audio/railgun_charge.wav'));
    this.load.audio(AudioKey.RailgunFire, assetUrl('audio/railgun_fire.wav'));

    // opcional, se existir
    this.load.image(ImageKey.Logo, assetUrl('visao/logo.png'));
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

  private createLoadingUi() {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const barW = 220;
    const barH = 12;

    const overlay = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x0b1426, 1);
    const title = this.add
      .text(cx, cy - 36, 'Carregando...', {
        fontFamily: 'Aquire',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ddecc8'
      })
      .setOrigin(0.5);
    const barBg = this.add
      .rectangle(cx, cy, barW, barH, 0x0b1426, 1)
      .setStrokeStyle(1, 0x8db34b, 1);
    const barFill = this.add
      .rectangle(cx - barW / 2, cy, 0, barH, 0x8db34b, 1)
      .setOrigin(0, 0.5);
    const percent = this.add
      .text(cx, cy + 22, '0%', {
        fontFamily: 'Aquire',
        fontSize: '24px',
        color: '#cfe7b8'
      })
      .setOrigin(0.5);

    this.load.on('progress', (value: number) => {
      barFill.width = Math.max(2, barW * value);
      percent.setText(`${Math.round(value * 100)}%`);
    });

    this.load.on('complete', () => {
      overlay.destroy();
      title.destroy();
      barBg.destroy();
      barFill.destroy();
      percent.destroy();
    });
  }
}
