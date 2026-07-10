/**
 * auth module — transport-agnostic error.
 *
 * The upstream module threw Hono's `HTTPException`, which pins it to Hono.
 * A plain error carrying a status lets the host map it (see `toErrorResponse`),
 * so the same service can sit behind Hono, SvelteKit, or anything else.
 */
export class AuthError extends Error {
	constructor(
		readonly status: 400 | 401 | 403 | 404 | 409 | 429,
		message: string,
		readonly code?: string
	) {
		super(message);
		this.name = 'AuthError';
	}
}

export function isAuthError(err: unknown): err is AuthError {
	return err instanceof AuthError;
}
