import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listEngineDefinitions, resolveEngineDefinition } from '$lib/engine/registry';
import { setActiveEngineVersion, ACTIVE_ENGINE_VERSION_KEY } from '$lib/engine/loader';
import { SettingsRepository } from '$lib/server/repositories/settings-repository';

function requireAdminSecret(request: Request, platform: App.Platform | undefined): void {
	const secret = platform?.env?.ADMIN_SECRET;
	if (!secret) throw error(503, 'Admin secret not configured');

	const auth = request.headers.get('authorization') ?? '';
	if (auth !== `Bearer ${secret}`) throw error(401, 'Unauthorized');
}

export const GET: RequestHandler = async ({ request, locals, platform }) => {
	requireAdminSecret(request, platform);

	const available = listEngineDefinitions().map((e) => ({
		version: e.engineVersion,
		displayName: e.displayName
	}));

	const activeVersion = await SettingsRepository.get(locals.db, ACTIVE_ENGINE_VERSION_KEY);
	const active = activeVersion ?? listEngineDefinitions()[0]?.engineVersion ?? null;

	return json({ active, available });
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	requireAdminSecret(request, platform);

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON');
	}

	if (typeof body !== 'object' || body === null || !('version' in body)) {
		throw error(400, 'Missing field: version');
	}

	const version = (body as Record<string, unknown>).version;
	if (typeof version !== 'string' || !version.trim()) {
		throw error(400, 'Invalid version');
	}

	if (!resolveEngineDefinition(version)) {
		const available = listEngineDefinitions().map((e) => e.engineVersion);
		throw error(422, `Unknown engine version "${version}". Available: ${available.join(', ')}`);
	}

	await setActiveEngineVersion(locals.db, version);

	return json({ ok: true, active: version });
};
