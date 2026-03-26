import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import type { GameOverData } from '../types';
import { uiFont, uiPx } from '../ui/metrics';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('gameover');
  }

  create(data: GameOverData) {
    const { score, duration } = data;
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const panelW = Math.min(uiPx(360), GAME_WIDTH - uiPx(48));
    const panelH = uiPx(360);
    const panelX = cx - panelW / 2;
    const panelY = cy - panelH / 2;
    const previousBest = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
    const isPersonalBest = score > previousBest;

    if (isPersonalBest) {
      localStorage.setItem('vj_best_score', String(score));
    }

    this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.5);

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.88);

    const isOffline =
      this.registry.get('__offline') === true || data.runId.startsWith('offline-');

    const panel = this.add.graphics().setDepth(10);
    panel.fillStyle(0x07111f, 0.96);
    panel.fillRoundedRect(panelX, panelY, panelW, panelH, uiPx(18));
    if (!isOffline) {
      panel.lineStyle(1, 0x8db34b, 0.18);
      panel.strokeRoundedRect(panelX, panelY, panelW, panelH, uiPx(18));
    }

    this.add
      .text(panelX + uiPx(22), panelY + uiPx(24), 'FIM DA RUN', {
        fontFamily: 'Arial',
        fontSize: uiFont(12),
        fontStyle: 'bold',
        color: '#8db34b'
      })
      .setDepth(11);

    this.add
      .text(panelX + uiPx(22), panelY + uiPx(58), score.toLocaleString('pt-BR'), {
        fontFamily: 'Arial',
        fontSize: uiFont(48),
        fontStyle: 'bold',
        color: '#b8de6b'
      })
      .setDepth(11);

    this.add
      .text(panelX + uiPx(22), panelY + uiPx(116), `PONTOS · ${duration}s`, {
        fontFamily: 'Arial',
        fontSize: uiFont(15),
        color: '#7d9468'
      })
      .setDepth(11);

    if (isPersonalBest) {
      const badgeY = panelY + uiPx(154);
      const badgeW = panelW - uiPx(44);
      const badge = this.add.graphics().setDepth(11);
      badge.fillStyle(0x8db34b, 0.12);
      badge.lineStyle(1, 0x8db34b, 0.22);
      badge.fillRoundedRect(panelX + uiPx(22), badgeY, badgeW, uiPx(42), 999);
      badge.strokeRoundedRect(panelX + uiPx(22), badgeY, badgeW, uiPx(42), 999);

      this.add
        .text(cx, badgeY + uiPx(21), 'Novo recorde pessoal!', {
          fontFamily: 'Arial',
          fontSize: uiFont(14),
          fontStyle: 'bold',
          color: '#b8de6b'
        })
        .setOrigin(0.5)
        .setDepth(12);
    }

    this.add
      .text(
        cx,
        panelY + uiPx(214),
        isOffline
          ? 'Modo offline — score não enviado ao servidor.'
          : 'No app com Svelte, o envio de score aparece como overlay HTML.',
        {
          fontFamily: 'Arial',
          fontSize: uiFont(13),
          color: isOffline ? '#ff9944' : '#b5d0a0',
          align: 'center',
          wordWrap: { width: panelW - uiPx(44) }
        }
      )
      .setOrigin(0.5)
      .setDepth(11);

    this.createButton({
      x: cx,
      y: panelY + uiPx(284),
      width: panelW - uiPx(44),
      label: isOffline ? 'Jogar novamente' : 'Jogar de novo',
      primary: true,
      onClick: () => this.scene.start('game')
    });

    if (!isOffline) {
      this.createButton({
        x: cx,
        y: panelY + uiPx(336),
        width: panelW - uiPx(44),
        label: 'Voltar ao menu',
        primary: false,
        onClick: () => this.scene.start('start')
      });
    }
  }

  private createButton(params: {
    x: number;
    y: number;
    width: number;
    label: string;
    primary: boolean;
    onClick: () => void;
  }) {
    const { x, y, width, label, primary, onClick } = params;
    const height = uiPx(44);
    const bg = this.add.graphics().setDepth(12);

    const draw = (hover: boolean) => {
      bg.clear();
      if (primary) {
        bg.fillStyle(hover ? 0x9ec654 : 0x8db34b, 1);
      } else {
        bg.fillStyle(hover ? 0x1f2b19 : 0x151c11, 1);
        bg.lineStyle(1, 0x8db34b, 0.18);
      }
      bg.fillRoundedRect(x - width / 2, y - height / 2, width, height, 999);
      if (!primary) {
        bg.strokeRoundedRect(x - width / 2, y - height / 2, width, height, 999);
      }
    };

    draw(false);

    this.add
      .text(x, y, label, {
        fontFamily: 'Arial',
        fontSize: uiFont(15),
        fontStyle: 'bold',
        color: primary ? '#07110c' : '#ddecc8'
      })
      .setOrigin(0.5)
      .setDepth(13);

    this.add
      .zone(x, y, width, height)
      .setInteractive({ useHandCursor: true })
      .setDepth(14)
      .on('pointerover', () => draw(true))
      .on('pointerout', () => draw(false))
      .on('pointerup', onClick);
  }
}
