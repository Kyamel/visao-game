import { submitRun } from '../../game/api/runClient';
import type { GameOverData, SubmitRunResponse } from '../../game/types';

const PENDING_AUTH_RUN_KEY = 'vj_pending_auth_run';

type PendingAuthRun = {
  data: GameOverData;
  storedAt: string;
};

export function savePendingAuthRun(data: GameOverData): void {
  if (typeof sessionStorage === 'undefined') return;

  sessionStorage.setItem(
    PENDING_AUTH_RUN_KEY,
    JSON.stringify({
      data,
      storedAt: new Date().toISOString()
    } satisfies PendingAuthRun)
  );
}

export function readPendingAuthRun(): PendingAuthRun | null {
  if (typeof sessionStorage === 'undefined') return null;

  try {
    const raw = sessionStorage.getItem(PENDING_AUTH_RUN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingAuthRun;
  } catch (error) {
    console.warn('Nao foi possivel ler a run pendente para vinculacao.', error);
    return null;
  }
}

export function clearPendingAuthRun(): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(PENDING_AUTH_RUN_KEY);
}

export async function submitPendingAuthRun(): Promise<SubmitRunResponse['result'] | null> {
  const pending = readPendingAuthRun();
  if (!pending || pending.data.invalidRun) return null;

  try {
    const result = await submitRun({
      runId: pending.data.runId,
      submitToken: pending.data.submitToken,
      finalTick: pending.data.finalTick,
      inputs: pending.data.inputs,
      anonymousProfile: null,
      clientSummary: {
        score: pending.data.score,
        durationMs: pending.data.duration * 1000,
        reason: pending.data.endReason
      }
    });

    if (!result.success || !result.validated || !result.result) {
      throw new Error('Score nao aceito pelo servidor.');
    }

    clearPendingAuthRun();
    return result.result;
  } catch (error) {
    throw error instanceof Error ? error : new Error('Falha ao salvar a run pendente.');
  }
}
