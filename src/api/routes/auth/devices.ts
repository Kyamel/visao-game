import { createRoute, z } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import { deviceListSchema, okSchema } from '$api/contracts/auth';
import { requirePlayer } from '$api/middleware/auth';

export const listDevicesRoute = createRoute({
	method: 'get',
	path: '/api/auth/devices',
	tags: ['Auth'],
	summary: 'List the devices this account has signed in from',
	responses: {
		200: {
			content: { 'application/json': { schema: deviceListSchema } },
			description: 'Known devices, most recent first.'
		},
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Not signed in.'
		}
	}
});

export const listDevicesHandler: RouteHandler<typeof listDevicesRoute, ApiEnv> = async (c) => {
	const { user } = await requirePlayer(c);
	const devices = await c.var.auth.listDevices(user.id);

	return c.json(
		devices.map((device) => ({
			id: device.id,
			device_label: device.deviceLabel,
			user_agent: device.userAgent,
			first_seen_at: device.firstSeenAt.toISOString(),
			last_seen_at: device.lastSeenAt.toISOString()
		})),
		200
	);
};

export const revokeDeviceRoute = createRoute({
	method: 'delete',
	path: '/api/auth/devices/{deviceId}',
	tags: ['Auth'],
	summary: 'Forget a device',
	description: 'The next sign-in from it counts as new and triggers an alert email.',
	request: { params: z.object({ deviceId: z.string() }) },
	responses: {
		200: { content: { 'application/json': { schema: okSchema } }, description: 'Forgotten.' },
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Not signed in.'
		},
		404: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'No such device for this account.'
		}
	}
});

export const revokeDeviceHandler: RouteHandler<typeof revokeDeviceRoute, ApiEnv> = async (c) => {
	const { user } = await requirePlayer(c);
	await c.var.auth.revokeDevice(user.id, c.req.valid('param').deviceId);
	return c.json({ ok: true as const }, 200);
};
