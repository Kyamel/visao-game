import { isHttpError } from '@sveltejs/kit';
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';
import { AuthError } from './auth/errors';

/**
 * Domain error for the API layer.
 *
 * Services still throw SvelteKit's `error()` today; `toErrorResponse` maps both
 * shapes onto the same `{ message }` body the SvelteKit routes returned, so
 * migrating a route does not change what clients see.
 */
export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

export function toErrorResponse(err: unknown, c: Context): Response {
	if (err instanceof ApiError) {
		return c.json({ message: err.message }, err.status as 400);
	}

	// The auth module is framework-free and throws its own error; this is the
	// only place that knows how to turn it into HTTP.
	if (err instanceof AuthError) {
		return c.json({ message: err.message, code: err.code }, err.status);
	}

	if (isHttpError(err)) {
		return c.json(err.body, err.status as 400);
	}

	if (err instanceof HTTPException) {
		return c.json({ message: err.message }, err.status);
	}

	console.error(err);
	return c.json({ message: 'Internal server error' }, 500);
}
