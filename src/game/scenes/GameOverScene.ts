import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import type { GameOverData } from '../types';
import { updateLocalBestScore } from '../stores/localBest';
import { uiFont, uiPx } from '../ui';
import { formatScore, formatDate } from '$lib/client/format';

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
    const isInvalid = data.invalidRun === true;
    const isOffline =
      isInvalid || this.registry.get('__offline') === true || data.runId.startsWith('offline-');
    const isPersonalBest = isInvalid ? false : updateLocalBestScore(score, { offline: isOffline });

    this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield');

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b1426, 1);

    const panel = this.add.graphics().setDepth(10);
    panel.fillStyle(0x07111f, 1);
    panel.fillRoundedRect(panelX, panelY, panelW, panelH, uiPx(18));
    if (!isOffline) {
      panel.lineStyle(1, 0x8db34b, 1);
      panel.strokeRoundedRect(panelX, panelY, panelW, panelH, uiPx(18));
    }

    this.add
      .text(panelX + uiPx(22), panelY + uiPx(24), 'FIM DA RUN', {
        fontFamily: 'Aquire',
        fontSize: uiFont(12),
        fontStyle: 'bold',
        color: '#8db34b'
      })
      .setDepth(11);

    this.add
      .text(panelX + uiPx(22), panelY + uiPx(58), formatScore(score), {
        fontFamily: 'Aquire',
        fontSize: uiFont(48),
        fontStyle: 'bold',
        color: '#b8de6b'
      })
      .setDepth(11);

    this.add
      .text(panelX + uiPx(22), panelY + uiPx(116), `PONTOS · ${duration}s`, {
        fontFamily: 'Aquire',
        fontSize: uiFont(15),
        color: '#7d9468'
      })
      .setDepth(11);

    if (isPersonalBest) {
      const badgeY = panelY + uiPx(154);
      const badgeW = panelW - uiPx(44);
      const badge = this.add.graphics().setDepth(11);
      badge.fillStyle(0x1f2b19, 1);
      badge.lineStyle(1, 0x8db34b, 1);
      badge.fillRoundedRect(panelX + uiPx(22), badgeY, badgeW, uiPx(42), 999);
      badge.strokeRoundedRect(panelX + uiPx(22), badgeY, badgeW, uiPx(42), 999);

      this.add
        .text(cx, badgeY + uiPx(21), 'Novo recorde pessoal!', {
          fontFamily: 'Aquire',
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
        isInvalid
          ? 'Debugger ativo — run inválida e score fora do leaderboard.'
          : isOffline
            ? 'Modo offline — score não enviado ao servidor.'
            : 'No app com Svelte, o envio de score aparece como overlay HTML.',
        {
          fontFamily: 'Aquire',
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
        bg.lineStyle(1, 0x8db34b, 1);
      }
      bg.fillRoundedRect(x - width / 2, y - height / 2, width, height, 999);
      if (!primary) {
        bg.strokeRoundedRect(x - width / 2, y - height / 2, width, height, 999);
      }
    };

    draw(false);

    this.add
      .text(x, y, label, {
        fontFamily: 'Aquire',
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
