import { requestPasswordReset } from '$api/routes/auth/password-reset';

export const POST = requestPasswordReset.handler;
