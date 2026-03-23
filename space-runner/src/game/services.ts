import type { RunResultPayload, SaveScoreResponse } from './types';

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export async function saveScoreMock(payload: RunResultPayload): Promise<SaveScoreResponse> {
  console.log('Mock API payload =>', payload);

  await wait(900);

  const fakeRank = Math.max(1, Math.floor(50 - payload.score / 180));

  return {
    ok: true,
    rank: fakeRank,
    runId: `run_${crypto.randomUUID().slice(0, 8)}`,
    message: 'Score salvo com sucesso no mock local.'
  };
}
