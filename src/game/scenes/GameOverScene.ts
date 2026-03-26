import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { COURSES } from '../../lib/constants';
import { submitRun } from '../services';
import type { GameOverData } from '../types';
import { buildGameOverHtml } from '../ui/templates';
import { UI_SCALE, uiPx } from '../ui/metrics';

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

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('gameover');
  }

  create(data: GameOverData) {
    const { score, duration, runId } = data;

    this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'starfield')
      .setAlpha(0.5);

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040a14, 0.88);

    const prev = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
    const isPersonalBest = score > prev;
    if (isPersonalBest) {
      localStorage.setItem('vj_best_score', String(score));
    }

    const { name: prevName, course: prevCourse, email: prevEmail } = loadStoredPlayer();

    const domEl = this.add.dom(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    domEl.createFromHTML(
      buildGameOverHtml({
        score,
        duration,
        isPersonalBest,
        prevName,
        prevCourse,
        prevEmail,
        uiScale: UI_SCALE,
        cardWidth: Math.min(uiPx(380), GAME_WIDTH - uiPx(48)),
        cardMaxHeight: GAME_HEIGHT - uiPx(120)
      })
    );
    domEl.setOrigin(0.5);

    const root = domEl.node as HTMLDivElement;
    const q = (id: string) => root.querySelector(`#${id}`);

    const playerFormEl  = q('playerForm') as HTMLDivElement | null;
    const savingSectionEl = q('savingSection') as HTMLDivElement | null;
    const resultSectionEl = q('resultSection') as HTMLDivElement | null;
    const rankNumEl     = q('rankNum') as HTMLDivElement | null;
    const rankLabelEl   = q('rankLabel') as HTMLParagraphElement | null;
    const saveErrorEl   = q('saveError') as HTMLParagraphElement | null;
    const formErrorEl   = q('formError') as HTMLParagraphElement | null;
    const nameEl        = q('playerName') as HTMLInputElement | null;
    const courseEl      = q('playerCourse') as HTMLSelectElement | null;
    const emailEl       = q('playerEmail') as HTMLInputElement | null;
    const submitBtnEl   = q('submitBtn') as HTMLButtonElement | null;
    const verifySectionEl = q('verifySection') as HTMLDivElement | null;
    const verifyEmailEl = q('verifyEmail') as HTMLInputElement | null;
    const verifyErrorEl = q('verifyError') as HTMLParagraphElement | null;
    const verifyBtnEl   = q('verifyBtn') as HTMLButtonElement | null;
    const verifySentEl  = q('verifySent') as HTMLParagraphElement | null;
    const restartBtnEl  = q('restartBtn') as HTMLButtonElement | null;

    let resolvedPlayerId: string | null = null;

    const handleSubmit = async () => {
      const name = nameEl?.value.trim() ?? '';
      const course = courseEl?.value ?? '';
      const email = emailEl?.value.trim() ?? '';

      if (!name) {
        if (formErrorEl) { formErrorEl.textContent = 'Digite seu nome.'; formErrorEl.style.display = 'block'; }
        return;
      }
      if (!course) {
        if (formErrorEl) { formErrorEl.textContent = 'Selecione seu curso.'; formErrorEl.style.display = 'block'; }
        return;
      }

      if (formErrorEl) formErrorEl.style.display = 'none';
      if (playerFormEl) playerFormEl.style.display = 'none';
      if (savingSectionEl) savingSectionEl.style.display = 'flex';

      localStorage.setItem('vj_last_player', JSON.stringify({ name, course, email }));
      localStorage.setItem('vj_last_run', JSON.stringify({ runId, playerName: name, course }));

      try {
        const storedPlayerId = localStorage.getItem('vj_player_id') || null;
      const result = await submitRun({
          runId: data.runId,
          submitToken: data.submitToken,
          finalTick: data.finalTick,
          inputs: data.inputs,
          playerId: storedPlayerId,
          playerInfo: { name, course, email: email || null },
          clientSummary: {
            score: data.score,
            durationMs: data.duration * 1000,
            reason: data.endReason
          }
        });

        if (!result.success || !result.validated || !result.result) {
          if (savingSectionEl) savingSectionEl.style.display = 'none';
          if (saveErrorEl) {
            saveErrorEl.textContent = 'Score não aceito pelo servidor.';
            saveErrorEl.style.display = 'block';
          }
          return;
        }

        resolvedPlayerId = result.result.playerId;
        localStorage.setItem('vj_player_id', result.result.playerId);

        if (savingSectionEl) savingSectionEl.style.display = 'none';
        if (resultSectionEl) resultSectionEl.style.display = 'flex';

        if (result.result.rank != null) {
          if (rankNumEl) rankNumEl.textContent = `#${result.result.rank}`;
          if (rankLabelEl) rankLabelEl.style.display = 'block';
        }

        if (!result.result.verified && email && verifySectionEl && verifyEmailEl) {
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

    const handleVerifyClick = async () => {
      if (!resolvedPlayerId || !verifyEmailEl?.value.trim()) return;

      const verifyEmail = verifyEmailEl.value.trim();

      if (verifyBtnEl) { verifyBtnEl.textContent = 'Enviando...'; verifyBtnEl.disabled = true; }
      if (verifyErrorEl) verifyErrorEl.style.display = 'none';

      try {
        const response = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ playerId: resolvedPlayerId, email: verifyEmail })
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
          if (verifyBtnEl) { verifyBtnEl.textContent = 'Enviar link de verificação'; verifyBtnEl.disabled = false; }
        }
      } catch {
        if (verifyErrorEl) { verifyErrorEl.textContent = 'Falha de rede.'; verifyErrorEl.style.display = 'block'; }
        if (verifyBtnEl) { verifyBtnEl.textContent = 'Enviar link de verificação'; verifyBtnEl.disabled = false; }
      }
    };

    const handleRestartClick = () => {
      this.scene.start('game');
    };

    submitBtnEl?.addEventListener('click', handleSubmit);
    nameEl?.addEventListener('keydown', (e) => { if (e.key === 'Enter') void handleSubmit(); });
    verifyBtnEl?.addEventListener('click', handleVerifyClick);
    restartBtnEl?.addEventListener('click', handleRestartClick);
    verifyEmailEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void handleVerifyClick();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      submitBtnEl?.removeEventListener('click', handleSubmit);
      verifyBtnEl?.removeEventListener('click', handleVerifyClick);
      restartBtnEl?.removeEventListener('click', handleRestartClick);
      domEl.destroy();
    });
  }
}
