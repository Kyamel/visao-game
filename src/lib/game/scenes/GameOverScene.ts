import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { COURSES, COURSE_LABELS } from '../../constants';

interface GameOverData {
  score: number;
  duration: number;
}

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('gameover');
  }

  create(data: GameOverData) {
    const { score, duration } = data;

    // Background
    this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield').setAlpha(0.5);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.88);

    // Personal best
    const prev = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
    const isPersonalBest = score > prev;
    if (isPersonalBest) localStorage.setItem('vj_best_score', String(score));

    // Previous player data
    let prevName = '', prevCourse = COURSES[0], prevEmail = '';
    try {
      const stored = localStorage.getItem('vj_last_player');
      if (stored) {
        const p = JSON.parse(stored);
        prevName   = p.name   ?? '';
        prevCourse = p.course ?? COURSES[0];
        prevEmail  = p.email  ?? '';
      }
    } catch { /* ignore */ }

    const escAttr = (s: string) => s.replace(/"/g, '&quot;').replace(/</g, '&lt;');

    const courseOptions = COURSES
      .map(c => `<option value="${c}"${c === prevCourse ? ' selected' : ''}>${COURSE_LABELS[c]}</option>`)
      .join('');

    const bestBadge = isPersonalBest
      ? `<div style="display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:rgba(141,179,75,.14);border:1px solid rgba(141,179,75,.28);color:#b8de6b;font-size:13px;font-weight:700;align-self:flex-start">🏆 Novo recorde pessoal!</div>`
      : '';

    const formHtml = `
<div style="width:380px;color:#ddecc8;font-family:Arial,sans-serif;display:flex;flex-direction:column;gap:10px;padding:20px 16px;box-sizing:border-box">

  <p style="font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9);margin:0">FIM DA RUN</p>

  <div style="font-size:48px;font-weight:900;line-height:1;background:linear-gradient(135deg,#b8de6b,#8db34b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">${score.toLocaleString('pt-BR')}</div>
  <p style="font-size:13px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:-6px 0 0">pontos</p>

  ${bestBadge}

  <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:2px 0">

  <!-- FORM -->
  <div id="formSection" style="display:flex;flex-direction:column;gap:10px">
    <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
      Nome
      <input id="playerName" type="text" maxlength="24" placeholder="Seu nome" value="${escAttr(prevName)}"
        style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:14px;outline:none;width:100%;box-sizing:border-box">
    </label>

    <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
      Curso
      <select id="playerCourse"
        style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:#0d1624;color:#ddecc8;font-size:14px;outline:none;-webkit-appearance:none;appearance:none;width:100%;box-sizing:border-box">
        ${courseOptions}
      </select>
    </label>

    <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
      E-mail <span style="font-size:10px;font-weight:400;text-transform:none">(opcional)</span>
      <input id="playerEmail" type="email" placeholder="voce@exemplo.com" value="${escAttr(prevEmail)}"
        style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:14px;outline:none;width:100%;box-sizing:border-box">
    </label>

    <p id="saveError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>

    <button id="saveBtn"
      style="padding:13px 16px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:13px;font-weight:800;font-size:14px;cursor:pointer;width:100%">
      Salvar no ranking
    </button>
  </div>

  <!-- RESULT (hidden initially) -->
  <div id="resultSection" style="display:none;flex-direction:column;gap:10px">
    <div id="rankNum" style="font-size:40px;font-weight:900;color:#b8de6b;line-height:1"></div>
    <p id="rankLabel" style="font-size:12px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:-4px 0 0;display:none">posição no ranking geral</p>

    <div id="verifySection" style="display:none;flex-direction:column;gap:8px;background:rgba(141,179,75,.06);border:1px solid rgba(141,179,75,.14);border-radius:14px;padding:12px 14px">
      <p style="font-size:13px;font-weight:800;color:rgba(184,222,107,.9);margin:0">Entrar no ranking UFOP</p>
      <p style="font-size:12px;color:rgba(221,236,200,.5);margin:0;line-height:1.5">Verifique um e-mail <strong style="color:#b8de6b">@ufop.edu.br</strong> para o ranking institucional.</p>
      <input id="verifyEmail" type="email" placeholder="voce@ufop.edu.br"
        style="border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px 12px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:13px;outline:none;width:100%;box-sizing:border-box">
      <p id="verifyError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>
      <button id="verifyBtn"
        style="padding:9px 14px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:13px;font-weight:700;font-size:12px;cursor:pointer;width:100%">
        Enviar link de verificação
      </button>
    </div>

    <p id="verifySent" style="font-size:13px;color:#8db34b;font-weight:700;display:none">✓ Link enviado! Verifique seu e-mail.</p>

    <a href="/leaderboard"
      style="padding:13px 16px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:13px;font-weight:800;font-size:14px;cursor:pointer;width:100%;box-sizing:border-box;text-align:center;display:block;text-decoration:none">
      Ver leaderboard
    </a>
  </div>

  <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:2px 0">

  <button id="restartBtn"
    style="padding:11px 16px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:13px;font-weight:700;font-size:13px;cursor:pointer;width:100%">
    ↺ Jogar de novo
  </button>
</div>`;

    const domEl = this.add.dom(20, 10, 'div', 'overflow-y:auto;max-height:840px', formHtml);

    const q = (id: string) =>
      domEl.node.querySelector(`#${id}`);

    const playerNameEl   = q('playerName') as unknown as HTMLInputElement;
    const playerCourseEl = q('playerCourse') as unknown as HTMLSelectElement;
    const playerEmailEl  = q('playerEmail') as unknown as HTMLInputElement;
    const saveErrorEl    = q('saveError');
    const saveBtnEl      = q('saveBtn') as unknown as HTMLButtonElement;
    const formSectionEl  = q('formSection');
    const resultSectionEl = q('resultSection');
    const rankNumEl      = q('rankNum');
    const rankLabelEl    = q('rankLabel');
    const verifySectionEl = q('verifySection');
    const verifyEmailEl  = q<HTMLInputElement>('verifyEmail');
    const verifyErrorEl  = q('verifyError');
    const verifyBtnEl    = q<HTMLButtonElement>('verifyBtn');
    const verifySentEl   = q('verifySent');
    const restartBtnEl   = q<HTMLButtonElement>('restartBtn');

    let savedPlayerId: string | null = null;

    const setFormDisabled = (disabled: boolean) => {
      if (playerNameEl)   playerNameEl.disabled   = disabled;
      if (playerCourseEl) playerCourseEl.disabled = disabled;
      if (playerEmailEl)  playerEmailEl.disabled  = disabled;
    };

    saveBtnEl?.addEventListener('click', async () => {
      const name   = playerNameEl?.value.trim() ?? '';
      const course = playerCourseEl?.value ?? '';
      const email  = playerEmailEl?.value.trim() ?? '';

      if (!name) {
        if (saveErrorEl) { saveErrorEl.textContent = 'Digite seu nome.'; saveErrorEl.style.display = 'block'; }
        return;
      }
      if (saveErrorEl) saveErrorEl.style.display = 'none';
      if (saveBtnEl)   { saveBtnEl.textContent = 'Salvando…'; saveBtnEl.disabled = true; }
      setFormDisabled(true);

      try {
        const startRes = await fetch('/api/run/start', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name, course, email: email || null }),
        });
        if (!startRes.ok) throw new Error(`Erro ao criar run: ${startRes.status}`);
        const { runId, playerId } = await startRes.json() as { runId: string; playerId: string };

        const submitRes = await fetch('/api/run/submit', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ runId, score, duration }),
        });
        if (!submitRes.ok) throw new Error(`Erro ao salvar: ${submitRes.status}`);
        const result = await submitRes.json() as {
          accepted: boolean; newBest?: boolean; rankGeral?: number; verified?: boolean;
        };

        if (!result.accepted) {
          if (saveErrorEl) { saveErrorEl.textContent = 'Score não aceito pelo servidor.'; saveErrorEl.style.display = 'block'; }
          if (saveBtnEl)   { saveBtnEl.textContent = 'Salvar no ranking'; saveBtnEl.disabled = false; }
          setFormDisabled(false);
          return;
        }

        localStorage.setItem('vj_last_run',    JSON.stringify({ runId, playerName: name, course }));
        localStorage.setItem('vj_last_player', JSON.stringify({ name, course, email }));
        savedPlayerId = playerId;

        if (formSectionEl)  formSectionEl.style.display  = 'none';
        if (resultSectionEl) resultSectionEl.style.display = 'flex';

        if (result.rankGeral != null) {
          if (rankNumEl)   rankNumEl.textContent = `#${result.rankGeral}`;
          if (rankLabelEl) rankLabelEl.style.display = 'block';
        }

        if (!result.verified && !!email && verifySectionEl && verifyEmailEl) {
          verifySectionEl.style.display = 'flex';
          verifyEmailEl.value = email;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha inesperada.';
        if (saveErrorEl) { saveErrorEl.textContent = msg; saveErrorEl.style.display = 'block'; }
        if (saveBtnEl)   { saveBtnEl.textContent = 'Salvar no ranking'; saveBtnEl.disabled = false; }
        setFormDisabled(false);
      }
    });

    verifyBtnEl?.addEventListener('click', async () => {
      if (!savedPlayerId || !verifyEmailEl?.value.trim()) return;
      const email = verifyEmailEl.value.trim();
      if (verifyBtnEl) { verifyBtnEl.textContent = 'Enviando…'; verifyBtnEl.disabled = true; }
      if (verifyErrorEl) verifyErrorEl.style.display = 'none';

      try {
        const res = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ playerId: savedPlayerId, email }),
        });
        if (res.ok) {
          if (verifySectionEl) verifySectionEl.style.display = 'none';
          if (verifySentEl)    verifySentEl.style.display    = 'block';
        } else {
          const errJson = await res.json().catch(() => ({})) as { message?: string };
          if (verifyErrorEl) { verifyErrorEl.textContent = errJson.message ?? 'Erro ao enviar.'; verifyErrorEl.style.display = 'block'; }
          if (verifyBtnEl)   { verifyBtnEl.textContent = 'Enviar link de verificação'; verifyBtnEl.disabled = false; }
        }
      } catch {
        if (verifyErrorEl) { verifyErrorEl.textContent = 'Falha de rede.'; verifyErrorEl.style.display = 'block'; }
        if (verifyBtnEl)   { verifyBtnEl.textContent = 'Enviar link de verificação'; verifyBtnEl.disabled = false; }
      }
    });

    restartBtnEl?.addEventListener('click', () => {
      this.scene.stop('gameover');
      this.scene.start('game');
    });
  }
}
