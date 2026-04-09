import { json } from '@sveltejs/kit';

export async function GET({ locals }) {
	return json({
		authenticated: Boolean(locals.player),
		player: locals.player
	});
}
