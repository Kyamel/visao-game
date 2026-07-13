import type * as GameTypes from '../types';

export type StartRunResponse = GameTypes.StartRunResponse;
export type SubmitRunChunkPayload = GameTypes.SubmitRunChunkPayload;
export type SubmitRunChunkResponse = GameTypes.SubmitRunChunkResponse;
export type SubmitRunPayload = GameTypes.SubmitRunPayload;
export type SubmitRunResponse = GameTypes.SubmitRunResponse;

export type RunClientOptions = {
	apiBaseUrl?: string | URL;
};

export type RunBugReportPayload = {
	runId: string;
	status: number;
	responseHeaders: Record<string, string>;
	payload: unknown;
};

export type RunApiClient = {
	startRun: (options?: RunClientOptions) => Promise<StartRunResponse>;
	submitRun: (payload: SubmitRunPayload, options?: RunClientOptions) => Promise<SubmitRunResponse>;
	uploadRunChunk: (
		payload: SubmitRunChunkPayload,
		options?: RunClientOptions
	) => Promise<SubmitRunChunkResponse>;
	submitError?: (payload: RunBugReportPayload, options?: RunClientOptions) => Promise<void>;
};

function apiUrl(path: `/api/${string}`, options: RunClientOptions = {}): string {
	if (!options.apiBaseUrl) return path;
	return new URL(path, options.apiBaseUrl).toString();
}

export async function startRun(options: RunClientOptions = {}): Promise<StartRunResponse> {
	const response = await fetch(apiUrl('/api/run/start', options), {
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

export async function submitRun(
	payload: SubmitRunPayload,
	options: RunClientOptions = {}
): Promise<SubmitRunResponse> {
	const response = await fetch(apiUrl('/api/run/submit', options), {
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
	payload: SubmitRunChunkPayload,
	options: RunClientOptions = {}
): Promise<SubmitRunChunkResponse> {
	const response = await fetch(apiUrl(`/api/run/${payload.runId}/chunks`, options), {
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

export async function submitError(
	payload: RunBugReportPayload,
	options: RunClientOptions = {}
): Promise<void> {
	const response = await fetch(apiUrl('/api/bug/submit-error', options), {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(payload)
	});

	if (!response.ok) {
		throw new Error(`Falha ao reportar erro da run (${response.status})`);
	}
}

export const defaultRunClient: RunApiClient = {
	startRun,
	submitRun,
	uploadRunChunk,
	submitError
};
