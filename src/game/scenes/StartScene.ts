import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { BOSS_SCORE_STEP } from '$lib/engine/constants';

export class StartScene extends Phaser.Scene {
  private stars!: Phaser.GameObjects.TileSprite;

  constructor() {
    super('start');
  }

  create() {
    this.stars = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.92);

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.22);

    if (this.textures.exists('logo')) {
      this.add.image(GAME_WIDTH / 2, 120, 'logo').setDisplaySize(180, 56).setOrigin(0.5);
    }

    this.add
      .text(GAME_WIDTH / 2, 190, 'Visão Challenge', {
        fontFamily: 'Arial',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ddecc8'
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 230, 'Destrua inimigos, enfrente o boss\ne salve seu score.', {
        fontFamily: 'Arial',
        fontSize: '13px',
        color: '#8aaa6e',
        align: 'center'
      })
      .setOrigin(0.5);

    // Instructions card
    const cardX = 40;
    const cardY = 280;
    const cardW = GAME_WIDTH - 80;
    const cardH = 92;

    const gfx = this.add.graphics();
    gfx.fillStyle(0xffffff, 0.04);
    gfx.fillRoundedRect(cardX, cardY, cardW, cardH, 14);
    gfx.lineStyle(1, 0x8db34b, 0.18);
    gfx.strokeRoundedRect(cardX, cardY, cardW, cardH, 14);

    const iStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial',
      fontSize: '12px',
      color: '#b5d0a0'
    };

    this.add.text(cardX + 14, cardY + 14, '← → ↑ ↓   Mover nave', iStyle);
    this.add.text(cardX + 14, cardY + 40, 'AUTO         Tiro automático', iStyle);
    this.add.text(cardX + 14, cardY + 66, `${BOSS_SCORE_STEP} pts    Aparece um boss`, iStyle);

    // Play button
    const btnW = 200;
    const btnH = 52;
    const btnX = GAME_WIDTH / 2;
    const btnY = 450;

    const btnBg = this.add.graphics().setDepth(10);
    const drawBtn = (hover: boolean) => {
      btnBg.clear();
      btnBg.fillStyle(hover ? 0x9ec654 : 0x7aa23c, 1);
      btnBg.fillRoundedRect(btnX - btnW / 2, btnY - btnH / 2, btnW, btnH, 14);
    };
    drawBtn(false);

    this.add
      .text(btnX, btnY, '▶  JOGAR', {
        fontFamily: 'Arial',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#07110c'
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .zone(btnX, btnY, btnW, btnH)
      .setInteractive({ useHandCursor: true })
      .setDepth(12)
      .on('pointerover', () => drawBtn(true))
      .on('pointerout', () => drawBtn(false))
      .on('pointerup', () => this.scene.start('game'));

    this.input.keyboard!.on('keydown-SPACE', () => this.scene.start('game'));
    this.input.keyboard!.on('keydown-ENTER', () => this.scene.start('game'));
  }

  update() {
    this.stars.tilePositionY -= 1;
  }
}
