/**
 * The signed-in player as the app carries it (in `event.locals.player`, in the
 * services). Resolved by `resolve-player.ts` from the JWT access token; kept as
 * its own type because it is what the rest of the server passes around.
 */
export type CurrentPlayer = {
	id: string;
	username: string;
	course: string;
	email: string | null;
	emailVerified: boolean;
	institutional: boolean;
};
