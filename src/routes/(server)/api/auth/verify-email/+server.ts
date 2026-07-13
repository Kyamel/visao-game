import { resendVerification } from '$api/routes/auth/verify-email';

export const POST = resendVerification.handler;
