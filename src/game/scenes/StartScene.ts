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
    const playButtonY = uiPx(486);
    const buttonGap = uiPx(18);
    const playButtonW = uiPx(240);
    const secondaryButtonW = uiPx(180);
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

    this.createPlayButton(GAME_WIDTH / 2, playButtonY, playButtonW, buttonH);
    this.createSecondaryButton(
      GAME_WIDTH / 2,
      playButtonY + buttonH + buttonGap,
      secondaryButtonW,
      uiPx(48),
      'CRÉDITOS',
      () => this.scene.start('credits')
    );

    this.input.keyboard!.on('keydown-SPACE', () => this.scene.start('game'));
    this.input.keyboard!.on('keydown-ENTER', () => this.scene.start('game'));
    this.input.keyboard!.on('keydown-C', () => this.scene.start('credits'));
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

  private createPlayButton(x: number, y: number, width: number, height: number) {
    const btnBg = this.add.graphics().setDepth(10);
    const drawBtn = (hover: boolean) => {
      btnBg.clear();
      btnBg.fillStyle(hover ? 0x9ec654 : 0x7aa23c, 1);
      btnBg.fillRoundedRect(x - width / 2, y - height / 2, width, height, uiPx(14));
    };
    drawBtn(false);

    const playLabel = this.add
      .text(0, 0, 'JOGAR', {
        fontFamily: 'Aquire',
        fontSize: uiFont(22),
        fontStyle: 'bold',
        color: '#07110c'
      })
      .setOrigin(0.5)
      .setDepth(11);

    const playIcon = this.add
      .text(0, 0, '▶', {
        fontFamily: 'Arial',
        fontSize: uiFont(22),
        color: '#07110c'
      })
      .setOrigin(0.5)
      .setDepth(11);

    const iconGap = uiPx(10);
    const totalWidth = playIcon.width + iconGap + playLabel.width;
    playIcon.setPosition(x - totalWidth / 2 + playIcon.width / 2, y);
    playLabel.setPosition(x + totalWidth / 2 - playLabel.width / 2, y);

    this.add
      .zone(x, y, width, height)
      .setInteractive({ useHandCursor: true })
      .setDepth(12)
      .on('pointerover', () => drawBtn(true))
      .on('pointerout', () => drawBtn(false))
      .on('pointerup', () => this.scene.start('game'));
  }

  private createSecondaryButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    onClick: () => void
  ) {
    const bg = this.add.graphics().setDepth(10);
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(0x0c1526, 0.88);
      bg.lineStyle(1, hover ? 0xb89bff : 0x8f78dd, 1);
      bg.fillRoundedRect(x - width / 2, y - height / 2, width, height, uiPx(14));
      bg.strokeRoundedRect(x - width / 2, y - height / 2, width, height, uiPx(14));
    };
    draw(false);

    this.add
      .text(x, y, label, {
        fontFamily: 'Aquire',
        fontSize: uiFont(15),
        color: '#e7dcff'
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .zone(x, y, width, height)
      .setInteractive({ useHandCursor: true })
      .setDepth(12)
      .on('pointerover', () => draw(true))
      .on('pointerout', () => draw(false))
      .on('pointerup', onClick);
  }
}
