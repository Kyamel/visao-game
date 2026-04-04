import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { listEngineDefinitions, resolveEngineDefinition } from '$lib/engine/registry';
import { setActiveEngineVersion, ACTIVE_ENGINE_VERSION_KEY } from '$lib/engine/loader';
import { SettingsRepository } from '$lib/server/repositories/settings-repository';

function requireAdmin(platform: App.Platform | undefined, secret: string | null): void {
	const adminSecret = platform?.env?.ADMIN_SECRET;
	if (!adminSecret) throw error(503, 'Admin secret not configured');
	if (secret !== adminSecret) throw error(401, 'Senha incorreta');
}

export const load: PageServerLoad = async ({ locals, platform, url }) => {
	const secret = url.searchParams.get('secret');
	requireAdmin(platform, secret);

	const available = listEngineDefinitions().map((e) => ({
		version: e.engineVersion,
		displayName: e.displayName
	}));

	const storedVersion = await SettingsRepository.get(locals.db, ACTIVE_ENGINE_VERSION_KEY);
	const active = storedVersion ?? available[0]?.version ?? null;

	return { available, active, secret };
};

export const actions: Actions = {
	default: async ({ request, locals, platform, url }) => {
		const secret = url.searchParams.get('secret');
		requireAdmin(platform, secret);

		const formData = await request.formData();
		const version = formData.get('version');

		if (typeof version !== 'string' || !version.trim()) {
			return { ok: false, error: 'Versão inválida.' };
		}

		if (!resolveEngineDefinition(version)) {
			const available = listEngineDefinitions().map((e) => e.engineVersion);
			return { ok: false, error: `Versão desconhecida: "${version}". Disponíveis: ${available.join(', ')}` };
		}

		await setActiveEngineVersion(locals.db, version);
		return { ok: true, active: version };
	}
};
