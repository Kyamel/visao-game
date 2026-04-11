import { json, error } from '@sveltejs/kit';
import { KnownLoginDeviceRepository } from '$lib/server/repositories/known-login-device-repository';

export async function GET({ locals }) {
	if (!locals.player) throw error(401, 'Login necessario.');

	const devices = await KnownLoginDeviceRepository.listByAccountId(locals.db, locals.player.id);

	return json(
		devices.map((d) => ({
			id: d.id,
			device_label: d.device_label,
			user_agent: d.user_agent,
			first_seen_at: d.first_seen_at,
			last_seen_at: d.last_seen_at
		}))
	);
}
