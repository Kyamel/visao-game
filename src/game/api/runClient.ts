import type {
	StartRunResponse,
	SubmitRunChunkPayload,
	SubmitRunChunkResponse,
	SubmitRunPayload,
	SubmitRunResponse
} from '../types';

export async function startRun(): Promise<StartRunResponse> {
	const response = await fetch('/api/run/start', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({})
	});

	if (!response.ok) {
		throw new Error('Falha ao iniciar a run');
	}

	return response.json();
}

export class SubmitRunHttpError extends Error {
	constructor(
		public readonly status: number,
		public readonly responseHeaders: Record<string, string>
	) {
		super(`Falha ao salvar o score (${status})`);
	}
}

export class RunChunkHttpError extends Error {
	constructor(
		public readonly status: number,
		public readonly responseHeaders: Record<string, string>
	) {
		super(`Falha ao enviar chunk da run (${status})`);
	}
}

function responseHeadersToRecord(headers: Headers): Record<string, string> {
	const result: Record<string, string> = {};
	headers.forEach((value, key) => {
		result[key] = value;
	});
	return result;
}

export async function submitRun(payload: SubmitRunPayload): Promise<SubmitRunResponse> {
	const response = await fetch('/api/run/submit', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(payload)
	});

	if (!response.ok) {
		throw new SubmitRunHttpError(response.status, responseHeadersToRecord(response.headers));
	}

	return response.json();
}

export async function uploadRunChunk(
	payload: SubmitRunChunkPayload
): Promise<SubmitRunChunkResponse> {
	const response = await fetch(`/api/run/${payload.runId}/chunks`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			submitToken: payload.submitToken,
			chunkIndex: payload.chunkIndex,
			fromTick: payload.fromTick,
			toTick: payload.toTick,
			initialButtons: payload.initialButtons,
			inputs: payload.inputs
		})
	});

	const contentType = response.headers.get('content-type') ?? '';
	if (contentType.includes('application/json')) {
		const body = (await response.json()) as SubmitRunChunkResponse;
		if (!response.ok && !body.reason) {
			throw new RunChunkHttpError(response.status, responseHeadersToRecord(response.headers));
		}
		return body;
	}

	if (!response.ok) {
		throw new RunChunkHttpError(response.status, responseHeadersToRecord(response.headers));
	}

	throw new Error('Resposta inesperada ao enviar chunk da run');
}
