import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ fetch, url }) => {
	const response = await fetch(new URL('/assets/share-preview.png', url));
	const headers = new Headers(response.headers);
	headers.set('cache-control', 'public, max-age=31536000, immutable');

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
};
