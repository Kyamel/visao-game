import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, BOSS_SCORE_STEP } from '../config';

export class StartScene extends Phaser.Scene {
  private stars!: Phaser.GameObjects.TileSprite;

  constructor() {
    super('start');
  }

  create() {
    // Scrolling starfield
    this.stars = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield').setAlpha(0.92);

    // Logo (loaded by BootScene)
    if (this.textures.exists('logo')) {
      this.add.image(GAME_WIDTH / 2, 160, 'logo').setDisplaySize(180, 56).setOrigin(0.5);
    }

    // Title
    this.add.text(GAME_WIDTH / 2, 238, 'Visão Challenge', {
      fontFamily: 'Arial', fontSize: '26px', fontStyle: 'bold', color: '#ddecc8',
    }).setOrigin(0.5);

    // Subtitle
    this.add.text(GAME_WIDTH / 2, 280, 'Destrua inimigos, enfrente o boss,\nsalve seu score.', {
      fontFamily: 'Arial', fontSize: '13px', color: '#8aaa6e', align: 'center',
    }).setOrigin(0.5);

    // Instructions card background
    const cw = 256, ch = 96, cx = GAME_WIDTH / 2 - cw / 2, cy = 340;
    const gfx = this.add.graphics();
    gfx.fillStyle(0xffffff, 0.04);
    gfx.fillRoundedRect(cx, cy, cw, ch, 14);
    gfx.lineStyle(1, 0x8db34b, 0.18);
    gfx.strokeRoundedRect(cx, cy, cw, ch, 14);

    const iStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial', fontSize: '12px', color: '#b5d0a0',
    };
    this.add.text(cx + 14, cy + 13, '← → ↑ ↓   Mover nave', iStyle);
    this.add.text(cx + 14, cy + 39, 'AUTO         Tiro automático', iStyle);
    this.add.text(cx + 14, cy + 63, `${BOSS_SCORE_STEP} pts    Aparece um boss`, iStyle);

    // Iniciar button
    const bx = GAME_WIDTH / 2, by = 500, bw = 164, bh = 52;
    const btnGfx = this.add.graphics();

    const drawBtn = (hover: boolean) => {
      btnGfx.clear();
      btnGfx.fillStyle(hover ? 0x9ec654 : 0x7aa23c, 1);
      btnGfx.fillRoundedRect(bx - bw / 2, by - bh / 2, bw, bh, 999);
    };
    drawBtn(false);

    const zone = this.add.zone(bx, by, bw, bh).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => drawBtn(true));
    zone.on('pointerout',  () => drawBtn(false));
    zone.on('pointerup',   () => {
      this.scene.stop('start');
      this.scene.start('game');
    });

    this.add.text(bx, by, '▶  Iniciar', {
      fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: '#07110c',
    }).setOrigin(0.5);
  }

  update() {
    this.stars.tilePositionY -= 1;
  }
}
