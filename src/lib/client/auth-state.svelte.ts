import type { AuthPlayer } from '$lib/types';

export const authState = $state({
  player: null as AuthPlayer | null,
  loaded: false
});

export function setAuthPlayer(player: AuthPlayer | null) {
  authState.player = player;
  authState.loaded = true;
}
