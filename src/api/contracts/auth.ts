import { z } from 'zod';
import { COURSES, type Course } from '$lib/constants';
import { named } from '$api/openapi';
import type { VisaoAuthUser } from '$lib/server/auth/d1-auth-store';

/**
 * These response shapes are load-bearing: the Svelte pages and
 * `src/lib/client/auth-page.ts` read them. They are reproduced exactly, so the
 * browser cannot tell how the endpoints are implemented.
 */

export const playerSchema = named(
	z.object({
		id: z.string(),
		username: z.string(),
		course: z.enum(COURSES),
		email: z.string().nullable(),
		emailVerified: z.boolean(),
		institutional: z.boolean()
	}),
	'Player'
);

export type PlayerPayload = z.infer<typeof playerSchema>;

export function toPlayerPayload(user: VisaoAuthUser): PlayerPayload {
	return {
		id: user.id,
		username: user.username,
		course: user.profile.course as Course,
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

export const authenticatedResponseSchema = named(
	z.object({ authenticated: z.literal(true), player: playerSchema }),
	'AuthenticatedResponse'
);

export const registerResponseSchema = named(
	z.object({
		authenticated: z.literal(true),
		player: playerSchema,
		verificationEmailSent: z.boolean()
	}),
	'RegisterResponse'
);

export const sessionResponseSchema = named(
	z.object({ authenticated: z.boolean(), player: playerSchema.nullable() }),
	'SessionResponse'
);

export const logoutResponseSchema = named(
	z.object({ authenticated: z.literal(false) }),
	'LogoutResponse'
);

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

export const passwordResetSentSchema = named(z.object({ sent: z.literal(true) }), 'ResetSent');
export const passwordResetDoneSchema = named(z.object({ reset: z.literal(true) }), 'ResetDone');

export const verificationResendSchema = named(
	z.object({ sent: z.boolean(), alreadyVerified: z.boolean() }),
	'VerificationResend'
);

export const sessionListSchema = named(
	z.array(
		z.object({
			id: z.string(),
			user_agent: z.string().nullable(),
			created_at: z.string(),
			last_seen_at: z.string(),
			expires_at: z.string(),
			isCurrent: z.boolean()
		})
	),
	'SessionList'
);

export const deviceListSchema = named(
	z.array(
		z.object({
			id: z.string(),
			device_label: z.string(),
			user_agent: z.string().nullable(),
			first_seen_at: z.string(),
			last_seen_at: z.string()
		})
	),
	'DeviceList'
);

export const confirmQuerySchema = z.object({ token: z.string().min(1) });

export const sessionIdParamSchema = z.object({ sessionId: z.string() });
export const deviceIdParamSchema = z.object({ deviceId: z.string() });

export const okSchema = named(z.object({ ok: z.literal(true) }), 'Ok');
