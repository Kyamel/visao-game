import { revokeSession } from '$api/routes/auth/sessions';

export const DELETE = revokeSession.handler;
