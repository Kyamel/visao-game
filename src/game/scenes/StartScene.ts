import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { uiFont, uiPx } from '../ui';

export class StartScene extends Phaser.Scene {
  private stars: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('start');
  }

  create() {
    const contentSide = uiPx(40);
    const logoY = uiPx(60);
    const titleY = uiPx(190);
    const subtitleY = uiPx(244);
    const cardY = uiPx(300);
    const cardW = GAME_WIDTH - contentSide * 2;
    const cardH = uiPx(100);
    const buttonY = uiPx(490);
    const buttonW = uiPx(240);
    const buttonH = uiPx(64);

    this.stars = this.createScrollingBackground('starfield');

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.22);

    if (this.textures.exists('logo')) {
      this.add
        .image(GAME_WIDTH / 2, logoY, 'logo')
        .setDisplaySize(uiPx(120), uiPx(120))
        .setOrigin(0.5, 0.0);
    }

    this.add
      .text(GAME_WIDTH / 2, titleY, 'Visão Challenge', {
        fontFamily: 'Aquire',
        fontSize: uiFont(28),
        fontStyle: 'bold',
        color: '#ddecc8'
      })
      .setOrigin(0.5, 0.0);

    this.add
      .text(GAME_WIDTH / 2, subtitleY, 'Destrua inimigos, enfrente o boss\ne salve seu score.', {
        fontFamily: 'Aquire',
        fontSize: uiFont(20),
        color: '#8aaa6e',
        align: 'center'
      })
      .setOrigin(0.5, 0.0);

    // Instructions card
    const cardX = contentSide;

    const gfx = this.add.graphics();
    gfx.fillStyle(0x0b1426, 1);
    gfx.fillRoundedRect(cardX, cardY, cardW, cardH, uiPx(14));
    gfx.lineStyle(1, 0x8db34b, 1);
    gfx.strokeRoundedRect(cardX, cardY, cardW, cardH, uiPx(14));
    gfx.setAlpha(0.4);

    const iStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Aquire',
      fontSize: uiFont(18),
      color: '#b5d0a0'
    };

    this.add
      .text(cardX + uiPx(20), cardY + uiPx(20), '← → ↑ ↓      Mover nave', iStyle)
      .setOrigin(0.0, 0.5);
    this.add
      .text(cardX + uiPx(20), cardY + uiPx(50), 'TOUCH        Joystick Virtual', iStyle)
      .setOrigin(0.0, 0.5);
    this.add
      .text(cardX + uiPx(20), cardY + uiPx(80), 'AUTO         Tiro automático', iStyle)
      .setOrigin(0.0, 0.5);

    // Play button
    const btnX = GAME_WIDTH / 2;

    const btnBg = this.add.graphics().setDepth(10);
    const drawBtn = (hover: boolean) => {
      btnBg.clear();
      btnBg.fillStyle(hover ? 0x9ec654 : 0x7aa23c, 1);
      btnBg.fillRoundedRect(
        btnX - buttonW / 2,
        buttonY - buttonH / 2,
        buttonW,
        buttonH,
        uiPx(14)
      );
    };
    drawBtn(false);

    const playLabel = this.add
      .text(0, 0, 'JOGAR', {
        fontFamily: 'Aquire',
        fontSize: uiFont(22),
        fontStyle: 'bold',
        color: '#07110c'
      })
      .setOrigin(0.5, 0.5)
      .setDepth(11);

    const playIcon = this.add
      .text(0, 0, '▶', {
        fontFamily: 'Arial',
        fontSize: uiFont(22),
        color: '#07110c'
      })
      .setOrigin(0.5, 0.5)
      .setDepth(11);

    const iconGap = uiPx(10);
    const totalWidth = playIcon.width + iconGap + playLabel.width;
    playIcon.setPosition(btnX - totalWidth / 2 + playIcon.width / 2, buttonY);
    playLabel.setPosition(btnX + totalWidth / 2 - playLabel.width / 2, buttonY);

    this.add
      .zone(btnX, buttonY, buttonW, buttonH)
      .setInteractive({ useHandCursor: true })
      .setDepth(12)
      .on('pointerover', () => drawBtn(true))
      .on('pointerout', () => drawBtn(false))
      .on('pointerup', () => this.scene.start('game'));

    this.input.keyboard!.on('keydown-SPACE', () => this.scene.start('game'));
    this.input.keyboard!.on('keydown-ENTER', () => this.scene.start('game'));
  }

  update() {
    this.scrollBackground(1);
  }

  private createScrollingBackground(texture: string): Phaser.GameObjects.Image[] {
    return [0, -GAME_HEIGHT].map((y) =>
      this.add
        .image(0, y, texture)
        .setOrigin(0, 0)
        .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
        .setAlpha(0.92)
    );
  }

  private scrollBackground(deltaY: number) {
    for (const star of this.stars) {
      star.y += deltaY;
      if (star.y >= GAME_HEIGHT) {
        star.y -= GAME_HEIGHT * 2;
      }
    }
  }
}
