import { json, error } from '@sveltejs/kit';
import { KnownLoginDeviceRepository } from '$lib/server/repositories/known-login-device-repository';

export async function DELETE({ locals, params }) {
	if (!locals.player) throw error(401, 'Login necessario.');

	const deleted = await KnownLoginDeviceRepository.deleteByIdAndAccountId(
		locals.db,
		params.deviceId,
		locals.player.id
	);

	if (!deleted) throw error(404, 'Dispositivo nao encontrado.');

	return json({ deleted: true });
}
