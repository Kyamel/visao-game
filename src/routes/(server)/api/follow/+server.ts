import { follow, unfollow } from '$api/routes/follow/follow';

export const POST = follow.handler;
export const DELETE = unfollow.handler;
