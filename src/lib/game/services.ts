import type { StartRunPayload, StartRunResponse, SubmitRunPayload, SubmitRunResponse } from './types';

export async function startRun(payload: StartRunPayload): Promise<StartRunResponse> {
  const response = await fetch('/api/run/start', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error('Falha ao iniciar a run');
  }

  return response.json();
}

export async function submitRun(payload: SubmitRunPayload): Promise<SubmitRunResponse> {
  const response = await fetch('/api/run/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error('Falha ao salvar o score');
  }

  return response.json();
}
