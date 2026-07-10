import { z } from '@hono/zod-openapi';
import { COURSES } from '$lib/constants';
import type { VisaoAuthUser } from '$lib/server/auth/d1-auth-store';

/**
 * These response shapes are load-bearing: the Svelte pages and
 * `src/lib/client/auth-page.ts` read them today. They are reproduced exactly,
 * so migrating the routes to Hono is invisible to the browser.
 */

export const playerSchema = z
	.object({
		id: z.string(),
		username: z.string(),
		course: z.string(),
		email: z.string().nullable(),
		emailVerified: z.boolean(),
		institutional: z.boolean()
	})
	.openapi('Player');

export type PlayerPayload = z.infer<typeof playerSchema>;

export function toPlayerPayload(user: VisaoAuthUser): PlayerPayload {
	return {
		id: user.id,
		username: user.username,
		course: user.profile.course,
		email: user.email,
		emailVerified: user.emailVerified,
		institutional: user.profile.institutional
	};
}

export const registerRequestSchema = z.object({
	username: z
		.string()
		.trim()
		.min(3)
		.max(24)
		.regex(/^[a-zA-Z0-9._-]+$/),
	course: z.enum(COURSES).optional().default('nenhum'),
	email: z.email(),
	password: z.string().min(8).max(128)
});

export const loginRequestSchema = z.object({
	login: z.string().trim().min(3).max(254),
	password: z.string().min(8).max(128)
});

export const authenticatedResponseSchema = z
	.object({
		authenticated: z.literal(true),
		player: playerSchema
	})
	.openapi('AuthenticatedResponse');

export const registerResponseSchema = authenticatedResponseSchema
	.extend({ verificationEmailSent: z.boolean() })
	.openapi('RegisterResponse');

export const sessionResponseSchema = z
	.object({
		authenticated: z.boolean(),
		player: playerSchema.nullable()
	})
	.openapi('SessionResponse');

export const logoutResponseSchema = z
	.object({ authenticated: z.literal(false) })
	.openapi('LogoutResponse');

export const refreshResponseSchema = authenticatedResponseSchema.openapi('RefreshResponse');

export const passwordResetRequestSchema = z.object({
	login: z.string().trim().min(3).max(254)
});

export const passwordResetConfirmSchema = z
	.object({
		token: z.string().min(20).max(512),
		password: z.string().min(8).max(128),
		passwordConfirm: z.string().min(8).max(128)
	})
	.refine((value) => value.password === value.passwordConfirm, {
		message: 'As senhas nao conferem.',
		path: ['passwordConfirm']
	});

export const passwordResetSentSchema = z.object({ sent: z.literal(true) }).openapi('ResetSent');
export const passwordResetDoneSchema = z.object({ reset: z.literal(true) }).openapi('ResetDone');

export const verificationResendSchema = z
	.object({ sent: z.boolean(), alreadyVerified: z.boolean() })
	.openapi('VerificationResend');

export const sessionListSchema = z
	.array(
		z.object({
			id: z.string(),
			user_agent: z.string().nullable(),
			created_at: z.string(),
			last_seen_at: z.string(),
			expires_at: z.string(),
			isCurrent: z.boolean()
		})
	)
	.openapi('SessionList');

export const deviceListSchema = z
	.array(
		z.object({
			id: z.string(),
			device_label: z.string(),
			user_agent: z.string().nullable(),
			first_seen_at: z.string(),
			last_seen_at: z.string()
		})
	)
	.openapi('DeviceList');

export const confirmQuerySchema = z.object({ token: z.string().min(1) });

export const okSchema = z.object({ ok: z.literal(true) }).openapi('Ok');
