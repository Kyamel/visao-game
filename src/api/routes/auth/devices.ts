import { deviceIdParamSchema, deviceListSchema, okSchema } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor, requirePlayer } from '$lib/server/auth/request-context';

export const listDevices = defineEndpoint({
	method: 'GET',
	path: '/api/auth/devices',
	tags: ['Auth'],
	summary: 'List the devices this account has signed in from',
	response: { schema: deviceListSchema, description: 'Known devices, most recent first.' },
	errors: { 401: 'Not signed in.' },

	async handler({ event }) {
		const { auth } = await authFor(event);
		const { user } = await requirePlayer(event, auth);

		const devices = await auth.listDevices(user.id);
		return devices.map((device) => ({
			id: device.id,
			device_label: device.deviceLabel,
			user_agent: device.userAgent,
			first_seen_at: device.firstSeenAt.toISOString(),
			last_seen_at: device.lastSeenAt.toISOString()
		}));
	}
});

export const revokeDevice = defineEndpoint({
	method: 'DELETE',
	path: '/api/auth/devices/[deviceId]',
	tags: ['Auth'],
	summary: 'Forget a device',
	description: 'The next sign-in from it counts as new and triggers an alert email.',
	request: { params: deviceIdParamSchema },
	response: { schema: okSchema, description: 'Forgotten.' },
	errors: { 401: 'Not signed in.', 404: 'No such device for this account.' },

	async handler({ params, event }) {
		const { auth } = await authFor(event);
		const { user } = await requirePlayer(event, auth);

		await auth.revokeDevice(user.id, params.deviceId);
		return { ok: true as const };
	}
});
