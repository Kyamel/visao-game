import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, BOSS_SCORE_STEP } from '../config';
import { COURSES } from '../../constants';
import type { StartFormData } from '../types';
import { buildStartFormHtml } from '../ui/templates';

function loadStoredPlayer(): { name: string; course: string; email: string } {
  try {
    const stored = localStorage.getItem('vj_last_player');
    if (stored) {
      const parsed = JSON.parse(stored) as { name?: string; course?: string; email?: string };
      return {
        name: parsed.name ?? '',
        course: parsed.course ?? COURSES[0],
        email: parsed.email ?? ''
      };
    }
  } catch {
    // ignore
  }
  return { name: '', course: COURSES[0], email: '' };
}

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

    const { name: prevName, course: prevCourse, email: prevEmail } = loadStoredPlayer();

    const dom = this.add.dom(GAME_WIDTH / 2, 610);
    dom.createFromHTML(buildStartFormHtml(prevName, prevCourse, prevEmail));
    dom.setOrigin(0.5);

    const root = dom.node as HTMLDivElement;
    const nameEl = root.querySelector('#playerName') as HTMLInputElement | null;
    const courseEl = root.querySelector('#playerCourse') as HTMLSelectElement | null;
    const emailEl = root.querySelector('#playerEmail') as HTMLInputElement | null;
    const errorEl = root.querySelector('#startError') as HTMLParagraphElement | null;
    const startBtnEl = root.querySelector('#startBtn') as HTMLButtonElement | null;

    const setDisabled = (disabled: boolean) => {
      if (nameEl) nameEl.disabled = disabled;
      if (courseEl) courseEl.disabled = disabled;
      if (emailEl) emailEl.disabled = disabled;
      if (startBtnEl) startBtnEl.disabled = disabled;
    };

    const startGame = () => {
      const name = nameEl?.value.trim() ?? '';
      const course = courseEl?.value ?? '';
      const email = emailEl?.value.trim() ?? '';

      if (!name) {
        if (errorEl) {
          errorEl.textContent = 'Digite seu nome.';
          errorEl.style.display = 'block';
        }
        return;
      }

      if (!course) {
        if (errorEl) {
          errorEl.textContent = 'Selecione seu curso.';
          errorEl.style.display = 'block';
        }
        return;
      }

      if (errorEl) errorEl.style.display = 'none';
      setDisabled(true);

      localStorage.setItem('vj_last_player', JSON.stringify({ name, course, email }));

      const payload: StartFormData = { name, course, email: email || undefined };
      this.scene.start('game', payload);
    };

    startBtnEl?.addEventListener('click', startGame);
    nameEl?.addEventListener('keydown', (e) => { if (e.key === 'Enter') startGame(); });
    emailEl?.addEventListener('keydown', (e) => { if (e.key === 'Enter') startGame(); });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      startBtnEl?.removeEventListener('click', startGame);
      dom.destroy();
    });
  }

  update() {
    this.stars.tilePositionY -= 1;
  }
}
