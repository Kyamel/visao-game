import { json } from '@sveltejs/kit';
import { buildOpenApiDocument } from '$api/openapi';
// Importing the registry is what registers every endpoint. Without it the
// document would describe only whatever else happened to be loaded.
import '$api/registry';

export const GET = () =>
	json(buildOpenApiDocument(__APP_VERSION__), {
		headers: { 'cache-control': 'no-store' }
	});
