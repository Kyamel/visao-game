import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { registeredEndpoints } from './endpoint';
import { apiContract } from './contract';
import { api } from './registry';

/**
 * Guards the one seam this design has: a path is written twice, once in the
 * endpoint's `path` and once in the SvelteKit route tree. These tests make the
 * two disagree loudly instead of silently.
 */

const ROUTE_TREE_ROOT = 'src/routes/(server)';
const ROUTES_ROOT = join(ROUTE_TREE_ROOT, 'api');

/** Routes that answer without a declared contract, and are allowed to. */
const UNCONTRACTED = new Set(['/api/openapi.json', '/api/docs']);

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((entry) => {
		const full = join(dir, entry);
		return statSync(full).isDirectory() ? walk(full) : [full];
	});
}

/** `src/routes/(server)/api/auth/sessions/[sessionId]/+server.ts` → `/api/auth/sessions/[sessionId]` */
function toRoutePath(file: string): string {
	const dir = relative(ROUTE_TREE_ROOT, file).split(sep).slice(0, -1).join('/');
	return `/${dir}`;
}

const serverFiles = walk(ROUTES_ROOT).filter((file) => file.endsWith('+server.ts'));

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

/** Matches both `export const GET =` and `export async function GET(`. */
function exportedMethods(file: string): string[] {
	const source = readFileSync(file, 'utf-8');
	return METHODS.filter((method) =>
		new RegExp(`export\\s+(?:const|(?:async\\s+)?function)\\s+${method}\\b`).test(source)
	);
}

describe('the endpoint registry', () => {
	it('registers every endpoint exactly once', () => {
		const keys = Object.keys(api);
		// Test fixtures register themselves under `/test`; only `/api` is the API.
		const specs = registeredEndpoints().filter((spec) => spec.path.startsWith('/api'));

		expect(specs).toHaveLength(keys.length);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it('matches each named client method to its endpoint method and path', () => {
		for (const [name, endpoint] of Object.entries(api)) {
			const contract = apiContract[name as keyof typeof apiContract];
			expect(contract).toEqual({
				method: endpoint.spec.method,
				path: endpoint.spec.path
			});
		}
	});

	it('gives every registered endpoint a +server.ts that SvelteKit can route', () => {
		const routed = new Map(serverFiles.map((file) => [toRoutePath(file), exportedMethods(file)]));

		for (const endpoint of Object.values(api)) {
			const { method, path } = endpoint.spec;
			expect(routed.get(path), `no +server.ts for ${method} ${path}`).toBeDefined();
			expect(routed.get(path), `${path} does not export ${method}`).toContain(method);
		}
	});

	it('leaves no handler under /api outside the registry', () => {
		const declared = new Set(
			Object.values(api).map((endpoint) => `${endpoint.spec.method} ${endpoint.spec.path}`)
		);

		const orphans: string[] = [];
		for (const file of serverFiles) {
			const path = toRoutePath(file);
			if (UNCONTRACTED.has(path)) continue;

			for (const method of exportedMethods(file)) {
				if (!declared.has(`${method} ${path}`)) orphans.push(`${method} ${path}`);
			}
		}

		// Every endpoint under /api now goes through defineEndpoint. A new
		// hand-written +server.ts here should be a deliberate choice, not a drift.
		expect(orphans).toEqual([]);
	});
});
