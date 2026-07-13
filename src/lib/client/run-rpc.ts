import {
	RunChunkHttpError,
	SubmitRunHttpError,
	type RunApiClient,
	type RunBugReportPayload,
	type RunClientOptions,
	type SubmitRunChunkPayload,
	type SubmitRunChunkResponse,
	type SubmitRunPayload,
	type SubmitRunResponse
} from '@visao/game/api/runClient';
import { COURSES, type Course } from '$lib/constants';
import { client, clientResponse, type RpcOptions } from './client';

function rpcOptions(options: RunClientOptions = {}): RpcOptions | undefined {
	return options.apiBaseUrl ? { apiBaseUrl: options.apiBaseUrl } : undefined;
}

function responseHeadersToRecord(headers: Headers): Record<string, string> {
	const result: Record<string, string> = {};
	headers.forEach((value, key) => {
		result[key] = value;
	});
	return result;
}

function isChunkResponse(value: unknown): value is SubmitRunChunkResponse {
	return typeof value === 'object' && value !== null && 'success' in value;
}

function toCourse(value: string | undefined): Course | undefined {
	return COURSES.includes(value as Course) ? (value as Course) : undefined;
}

function toSubmitRunBody(payload: SubmitRunPayload) {
	return {
		...payload,
		anonymousProfile: payload.anonymousProfile
			? {
					name: payload.anonymousProfile.name,
					course: toCourse(payload.anonymousProfile.course)
				}
			: payload.anonymousProfile
	};
}

export async function startRun(options: RunClientOptions = {}) {
	return client.api.run.start.$post({ body: {} }, rpcOptions(options));
}

export async function submitRun(
	payload: SubmitRunPayload,
	options: RunClientOptions = {}
): Promise<SubmitRunResponse> {
	const response = await clientResponse.api.run.submit.$post(
		{ body: toSubmitRunBody(payload) },
		rpcOptions(options)
	);
	if (!response.ok) {
		throw new SubmitRunHttpError(response.status, responseHeadersToRecord(response.headers));
	}
	return response.data;
}

export async function uploadRunChunk(
	payload: SubmitRunChunkPayload,
	options: RunClientOptions = {}
): Promise<SubmitRunChunkResponse> {
	const response = await clientResponse.api.run(payload.runId).chunks.$post(
		{
			body: {
				submitToken: payload.submitToken,
				chunkIndex: payload.chunkIndex,
				fromTick: payload.fromTick,
				toTick: payload.toTick,
				initialButtons: payload.initialButtons,
				inputs: payload.inputs
			}
		},
		rpcOptions(options)
	);

	if (response.ok) return response.data;
	if (isChunkResponse(response.data)) return response.data;

	throw new RunChunkHttpError(response.status, responseHeadersToRecord(response.headers));
}

export async function submitError(
	payload: RunBugReportPayload,
	options: RunClientOptions = {}
): Promise<void> {
	await client.api.bug['submit-error'].$post({ body: payload }, rpcOptions(options));
}

export const runRpcClient: RunApiClient = {
	startRun,
	submitRun,
	uploadRunChunk,
	submitError
};
