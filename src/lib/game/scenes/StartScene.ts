// $lib/game/scenes/StartScene.ts
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, BOSS_SCORE_STEP } from '../config';
import { COURSES, COURSE_LABELS } from '../../constants';

type StartFormData = {
  name: string;
  course: string;
  email?: string;
};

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

    let prevName = '';
    let prevCourse = COURSES[0];
    let prevEmail = '';

    try {
      const stored = localStorage.getItem('vj_last_player');
      if (stored) {
        const parsed = JSON.parse(stored);
        prevName = parsed.name ?? '';
        prevCourse = parsed.course ?? COURSES[0];
        prevEmail = parsed.email ?? '';
      }
    } catch {
      // ignore
    }

    const escAttr = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const courseOptions = COURSES.map(
      (course) =>
        `<option value="${course}"${course === prevCourse ? ' selected' : ''}>${COURSE_LABELS[course]}</option>`
    ).join('');

    const html = `
      <div style="width:340px;max-width:340px;padding:18px 16px;box-sizing:border-box;border-radius:18px;background:rgba(4,10,20,.86);border:1px solid rgba(141,179,75,.16);backdrop-filter:blur(6px);color:#ddecc8;font-family:Arial,sans-serif;display:flex;flex-direction:column;gap:10px">
        <p style="margin:0;font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9)">Iniciar run</p>

        <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
          Nome
          <input id="playerName" type="text" maxlength="24" placeholder="Seu nome" value="${escAttr(prevName)}"
            style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:14px;outline:none;width:100%;box-sizing:border-box">
        </label>

        <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
          Curso
          <select id="playerCourse"
            style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:#0d1624;color:#ddecc8;font-size:14px;outline:none;appearance:none;width:100%;box-sizing:border-box">
            ${courseOptions}
          </select>
        </label>

        <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
          E-mail <span style="font-size:10px;font-weight:400;text-transform:none">(opcional)</span>
          <input id="playerEmail" type="email" placeholder="voce@exemplo.com" value="${escAttr(prevEmail)}"
            style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:14px;outline:none;width:100%;box-sizing:border-box">
        </label>

        <p id="startError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>

        <button id="startBtn"
          style="padding:13px 16px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:13px;font-weight:800;font-size:14px;cursor:pointer;width:100%">
          ▶ Iniciar
        </button>
      </div>
    `;

    const dom = this.add.dom(GAME_WIDTH / 2, 610);
    dom.createFromHTML(html);
    dom.setOrigin(0.5);

    const root = dom.node as HTMLDivElement;

    const q = <T extends Element>(id: string) => root.querySelector(`#${id}`) as T | null;

    const nameEl = q<HTMLInputElement>('playerName');
    const courseEl = q<HTMLSelectElement>('playerCourse');
    const emailEl = q<HTMLInputElement>('playerEmail');
    const errorEl = q<HTMLParagraphElement>('startError');
    const startBtnEl = q<HTMLButtonElement>('startBtn');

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

      const payload: StartFormData = {
        name,
        course,
        email: email || undefined
      };

      localStorage.setItem(
        'vj_last_player',
        JSON.stringify({
          name,
          course,
          email
        })
      );

      this.scene.start('game', payload);
    };

    startBtnEl?.addEventListener('click', startGame);

    nameEl?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') startGame();
    });

    emailEl?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') startGame();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      startBtnEl?.removeEventListener('click', startGame);
      dom.destroy();
    });
  }

  update() {
    this.stars.tilePositionY -= 1;
  }
}