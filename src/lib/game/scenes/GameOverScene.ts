// $lib/game/scenes/GameOverScene.ts
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { COURSES, COURSE_LABELS } from '../../constants';
import { submitRun } from '../services';

interface GameOverData {
  score: number;
  duration: number;
  runId: string;
  playerId: string;
  playerName: string;
  course: string;
  email?: string;
  emailPendingVerification: boolean;
}

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('gameover');
  }

  create(data: GameOverData) {
    const {
      score,
      duration,
      runId,
      playerId,
      playerName,
      course,
      email
    } = data;

    this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.5);

    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      0x040a14,
      0.88
    );

    const prev = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
    const isPersonalBest = score > prev;
    if (isPersonalBest) {
      localStorage.setItem('vj_best_score', String(score));
    }

    let prevName = playerName;
    let prevCourse = course || COURSES[0];
    let prevEmail = email ?? '';

    try {
      const stored = localStorage.getItem('vj_last_player');
      if (stored) {
        const parsed = JSON.parse(stored);
        prevName = parsed.name ?? prevName;
        prevCourse = parsed.course ?? prevCourse;
        prevEmail = parsed.email ?? prevEmail;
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
      (c) =>
        `<option value="${c}"${c === prevCourse ? ' selected' : ''}>${COURSE_LABELS[c]}</option>`
    ).join('');

    const bestBadge = isPersonalBest
      ? `<div style="display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:rgba(141,179,75,.14);border:1px solid rgba(141,179,75,.28);color:#b8de6b;font-size:13px;font-weight:700;align-self:flex-start">🏆 Novo recorde pessoal!</div>`
      : '';

    const html = `
      <div style="width:380px;max-width:380px;color:#ddecc8;font-family:Arial,sans-serif;display:flex;flex-direction:column;gap:10px;padding:20px 16px;box-sizing:border-box;border-radius:18px;background:rgba(4,10,20,.90);border:1px solid rgba(141,179,75,.16);backdrop-filter:blur(6px)">
        <p style="font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9);margin:0">FIM DA RUN</p>

        <div style="font-size:48px;font-weight:900;line-height:1;background:linear-gradient(135deg,#b8de6b,#8db34b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">${score.toLocaleString('pt-BR')}</div>
        <p style="font-size:13px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:-6px 0 0">pontos</p>

        ${bestBadge}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px">
          <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06)">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(221,236,200,.45)">Jogador</div>
            <div style="font-size:14px;font-weight:700;color:#ddecc8;margin-top:4px">${escAttr(playerName)}</div>
          </div>

          <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06)">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(221,236,200,.45)">Duração</div>
            <div style="font-size:14px;font-weight:700;color:#ddecc8;margin-top:4px">${duration}s</div>
          </div>
        </div>

        <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06)">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(221,236,200,.45)">Curso</div>
          <div style="font-size:14px;font-weight:700;color:#ddecc8;margin-top:4px">${COURSE_LABELS[course as keyof typeof COURSE_LABELS] ?? course}</div>
        </div>

        <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:2px 0">

        <div id="savingSection" style="display:flex;flex-direction:column;gap:8px">
          <p id="savingStatus" style="font-size:13px;color:#b5d0a0;margin:0">Salvando score...</p>
        </div>

        <div id="resultSection" style="display:none;flex-direction:column;gap:10px">
          <div id="rankNum" style="font-size:40px;font-weight:900;color:#b8de6b;line-height:1"></div>
          <p id="rankLabel" style="font-size:12px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:-4px 0 0;display:none">posição no ranking geral</p>

          <div id="verifySection" style="display:none;flex-direction:column;gap:8px;background:rgba(141,179,75,.06);border:1px solid rgba(141,179,75,.14);border-radius:14px;padding:12px 14px">
            <p style="font-size:13px;font-weight:800;color:rgba(184,222,107,.9);margin:0">Entrar no ranking UFOP</p>
            <p style="font-size:12px;color:rgba(221,236,200,.5);margin:0;line-height:1.5">Verifique um e-mail <strong style="color:#b8de6b">@ufop.edu.br</strong> para o ranking institucional.</p>

            <input id="verifyEmail" type="email" placeholder="voce@ufop.edu.br" value="${escAttr(prevEmail)}"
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

        <p id="saveError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>

        <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:2px 0">

        <button id="restartBtn"
          style="padding:11px 16px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:13px;font-weight:700;font-size:13px;cursor:pointer;width:100%">
          ↺ Jogar de novo
        </button>
      </div>
    `;

    const domEl = this.add.dom(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    domEl.createFromHTML(html);
    domEl.setOrigin(0.5);

    const root = domEl.node as HTMLDivElement;

    const q = <T extends Element>(id: string) => root.querySelector(`#${id}`) as T | null;

    const savingSectionEl = q<HTMLDivElement>('savingSection');
    const resultSectionEl = q<HTMLDivElement>('resultSection');
    const rankNumEl = q<HTMLDivElement>('rankNum');
    const rankLabelEl = q<HTMLParagraphElement>('rankLabel');
    const saveErrorEl = q<HTMLParagraphElement>('saveError');
    const verifySectionEl = q<HTMLDivElement>('verifySection');
    const verifyEmailEl = q<HTMLInputElement>('verifyEmail');
    const verifyErrorEl = q<HTMLParagraphElement>('verifyError');
    const verifyBtnEl = q<HTMLButtonElement>('verifyBtn');
    const verifySentEl = q<HTMLParagraphElement>('verifySent');
    const restartBtnEl = q<HTMLButtonElement>('restartBtn');

    const submitScore = async () => {
      try {
        const result = await submitRun({
          runId,
          score,
          duration
        });

        if (!result.accepted) {
          if (savingSectionEl) savingSectionEl.style.display = 'none';
          if (saveErrorEl) {
            saveErrorEl.textContent = 'Score não aceito pelo servidor.';
            saveErrorEl.style.display = 'block';
          }
          return;
        }

        localStorage.setItem(
          'vj_last_run',
          JSON.stringify({
            runId,
            playerName,
            course
          })
        );

        localStorage.setItem(
          'vj_last_player',
          JSON.stringify({
            name: playerName,
            course,
            email: email ?? ''
          })
        );

        if (savingSectionEl) savingSectionEl.style.display = 'none';
        if (resultSectionEl) resultSectionEl.style.display = 'flex';

        if (result.rankGeral != null) {
          if (rankNumEl) rankNumEl.textContent = `#${result.rankGeral}`;
          if (rankLabelEl) rankLabelEl.style.display = 'block';
        }

        if (!result.verified && email && verifySectionEl && verifyEmailEl) {
          verifySectionEl.style.display = 'flex';
          verifyEmailEl.value = email;
        }
      } catch (err) {
        if (savingSectionEl) savingSectionEl.style.display = 'none';
        if (saveErrorEl) {
          saveErrorEl.textContent =
            err instanceof Error ? err.message : 'Falha inesperada ao salvar.';
          saveErrorEl.style.display = 'block';
        }
      }
    };

    void submitScore();

    const handleVerifyClick = async () => {
      if (!playerId || !verifyEmailEl?.value.trim()) return;

      const verifyEmail = verifyEmailEl.value.trim();

      if (verifyBtnEl) {
        verifyBtnEl.textContent = 'Enviando...';
        verifyBtnEl.disabled = true;
      }

      if (verifyErrorEl) {
        verifyErrorEl.style.display = 'none';
      }

      try {
        const response = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            playerId,
            email: verifyEmail
          })
        });

        if (response.ok) {
          if (verifySectionEl) verifySectionEl.style.display = 'none';
          if (verifySentEl) verifySentEl.style.display = 'block';
        } else {
          const errJson = (await response.json().catch(() => ({}))) as { message?: string };

          if (verifyErrorEl) {
            verifyErrorEl.textContent = errJson.message ?? 'Erro ao enviar.';
            verifyErrorEl.style.display = 'block';
          }

          if (verifyBtnEl) {
            verifyBtnEl.textContent = 'Enviar link de verificação';
            verifyBtnEl.disabled = false;
          }
        }
      } catch {
        if (verifyErrorEl) {
          verifyErrorEl.textContent = 'Falha de rede.';
          verifyErrorEl.style.display = 'block';
        }

        if (verifyBtnEl) {
          verifyBtnEl.textContent = 'Enviar link de verificação';
          verifyBtnEl.disabled = false;
        }
      }
    };

    const handleRestartClick = () => {
      this.scene.start('start');
    };

    verifyBtnEl?.addEventListener('click', handleVerifyClick);
    restartBtnEl?.addEventListener('click', handleRestartClick);

    verifyEmailEl?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        void handleVerifyClick();
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      verifyBtnEl?.removeEventListener('click', handleVerifyClick);
      restartBtnEl?.removeEventListener('click', handleRestartClick);
      domEl.destroy();
    });
  }
}