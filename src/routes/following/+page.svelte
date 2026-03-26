<script lang="ts">
  import { COURSE_LABELS } from '$lib/constants';
  import type { FollowingEntry } from '$lib/types';
  import { resolve } from '$app/paths';

  let myPlayerId = $state<string | null>(null);
  let following = $state<FollowingEntry[]>([]);
  let loading = $state(true);
  let errorMsg = $state('');
  let unfollowingId = $state<string | null>(null);

  async function load() {
    loading = true;
    errorMsg = '';
    following = [];
    const pid = myPlayerId;
    if (!pid) { loading = false; return; }
    try {
      const res = await fetch(`/api/following?followerId=${pid}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data = await res.json() as { following: FollowingEntry[] };
      following = data.following;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  async function unfollow(followedId: string) {
    if (!myPlayerId) return;
    unfollowingId = followedId;
    try {
      const res = await fetch('/api/follow', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ followerId: myPlayerId, followedId })
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      following = following.filter((f) => f.playerId !== followedId);
    } catch {
      // silent fail
    } finally {
      unfollowingId = null;
    }
  }

  function fmtDate(iso: string) {
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  $effect(() => {
    myPlayerId = localStorage.getItem('vj_player_id');
    load();
  });
</script>

<svelte:head>
  <title>Seguindo — Visão Júnior</title>
</svelte:head>

<section class="section container">
  <div class="section-heading">
    <div>
      <p class="eyebrow">Comunidade</p>
      <h1>Seguindo</h1>
      <p>Jogadores que você segue, rankeados pelo melhor score.</p>
    </div>
  </div>

  {#if !myPlayerId && !loading}
    <div class="panel">
      <p>Você precisa jogar pelo menos uma partida para seguir outros jogadores.
        <a href="/play" class="btn btn--primary" style="margin-left:12px">Jogar agora →</a>
      </p>
    </div>
  {:else if loading}
    <div class="panel"><p>Carregando…</p></div>
  {:else if errorMsg}
    <div class="panel" style="border-color:rgba(255,80,80,.3)"><p style="color:#c0392b">{errorMsg}</p></div>
  {:else if following.length === 0}
    <div class="panel">
      <p style="color:var(--color-muted)">Você ainda não segue ninguém.
        Encontre jogadores no <a href="/leaderboard">Leaderboard</a> e clique no nome para ver o perfil.
      </p>
    </div>
  {:else}
    <div class="panel">
      <div class="table-shell">
        <table class="leaderboard-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Jogador</th>
              <th>Curso</th>
              <th>Status</th>
              <th>Melhor score</th>
              <th>Seguindo desde</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each following as entry (entry.playerId)}
              <tr>
                <td><span class="rank-badge">{entry.rank}</span></td>
                <td>
                  <a href={resolve(`/player/${entry.playerId}`)} class="player-link">
                    <strong>{entry.name}</strong>
                  </a>
                </td>
                <td style="color:var(--color-muted); font-size:.9rem">
                  {COURSE_LABELS[entry.course] ?? entry.course}
                </td>
                <td>
                  {#if entry.verified}
                    <span class="chip chip--verified">Institucional</span>
                  {:else}
                    <span class="chip">Aberto</span>
                  {/if}
                </td>
                <td><strong>{entry.score.toLocaleString('pt-BR')}</strong></td>
                <td style="color:var(--color-muted); font-size:.85rem">{fmtDate(entry.followedAt)}</td>
                <td>
                  <button
                    class="unfollow-btn"
                    disabled={unfollowingId === entry.playerId}
                    onclick={() => unfollow(entry.playerId)}
                    title="Deixar de seguir"
                  >✕</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}
</section>

<style>
  .player-link {
    color: inherit;
    text-decoration: none;
  }
  .player-link:hover strong {
    color: var(--color-brand, #8db34b);
    text-decoration: underline;
  }
  .unfollow-btn {
    background: rgba(255,80,80,.12);
    border: 1px solid rgba(255,80,80,.2);
    border-radius: 6px;
    color: #e07070;
    padding: 3px 8px;
    cursor: pointer;
    font-size: .8rem;
    transition: background .15s;
  }
  .unfollow-btn:hover:not(:disabled) { background: rgba(255,80,80,.25); }
  .unfollow-btn:disabled { opacity: .4; cursor: default; }
</style>
