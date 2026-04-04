import { fetchAuthSession } from '$lib/client/auth';
import { setAuthPlayer } from '$lib/client/auth-state.svelte';
import type { AuthPlayer } from '$lib/types';

export function persistPlayer(player: AuthPlayer | null) {
  setAuthPlayer(player);

  if (player) {
    localStorage.setItem('vj_player_id', player.id);
    return;
  }

  localStorage.removeItem('vj_player_id');
}

export async function loadAuthPlayer(): Promise<AuthPlayer | null> {
  const session = await fetchAuthSession();
  persistPlayer(session.player);
  return session.player;
}

export async function readErrorMessage(response: Response, fallback: string) {
  try {
    const text = await response.text();
    return text || fallback;
  } catch {
    return fallback;
  }
}
