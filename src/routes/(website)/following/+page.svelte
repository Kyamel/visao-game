<script lang="ts">
  import { COURSE_LABELS } from '$lib/constants';
  import { resolve } from '$app/paths';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import StatusChip from '$lib/components/StatusChip.svelte';
  import type { FollowingEntry } from '$lib/types';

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
    } catch (err) {
      console.warn('Falha ao deixar de seguir.', err);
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

<PageSection>
  <SectionHeading
    eyebrow="Comunidade"
    title="Seguindo"
    description="Jogadores que você segue, rankeados pelo melhor score."
  />

  {#if !myPlayerId && !loading}
    <Panel>
      <div class="empty-state">
        <p>Você precisa jogar pelo menos uma partida para seguir outros jogadores.</p>
        <Button href="/play">Jogar agora →</Button>
      </div>
    </Panel>
  {:else if loading}
    <Panel><p class="muted">Carregando…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else if following.length === 0}
    <Panel>
      <p class="muted">Você ainda não segue ninguém.
        Encontre jogadores no <a href="/leaderboard">Leaderboard</a> e clique no nome para ver o perfil.
      </p>
    </Panel>
  {:else}
    <Panel>
      <div class="table-shell">
        <table>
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
                <td class="muted sm">
                  {COURSE_LABELS[entry.course] ?? entry.course}
                </td>
                <td>
                  {#if entry.verified}
                    <StatusChip variant="verified">Institucional</StatusChip>
                  {:else}
                    <StatusChip>Aberto</StatusChip>
                  {/if}
                </td>
                <td><strong>{entry.score.toLocaleString('pt-BR')}</strong></td>
                <td class="muted sm">{fmtDate(entry.followedAt)}</td>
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
    </Panel>
  {/if}
</PageSection>

<style>
  .muted  { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

  .empty-state {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
  }

  .empty-state p {
    margin: 0;
    max-width: 52ch;
  }

  .table-shell { overflow-x: auto; }

  table { width: 100%; border-collapse: collapse; }
  th, td {
    padding: var(--space-md) var(--space-sm);
    border-bottom: 1px solid var(--color-border);
    text-align: left;
  }
  th { color: var(--color-muted); font-size: var(--text-sm); }
  td.muted { color: var(--color-muted); }
  td.sm { font-size: var(--text-sm); }

  .rank-badge {
    min-width: 34px; height: 34px;
    border-radius: var(--radius-full);
    background: var(--color-brand-light);
    color: var(--color-brand-dark);
    display: inline-grid;
    place-items: center;
    font-weight: var(--fw-900);
  }

  .player-link { color: inherit; text-decoration: none; }
  .player-link:hover strong {
    color: var(--color-brand);
    text-decoration: underline;
  }

  .unfollow-btn {
    background: var(--color-danger-bg);
    border: 1px solid var(--color-danger-border);
    border-radius: var(--radius-sm);
    color: var(--color-danger);
    padding: 3px var(--space-sm);
    cursor: pointer;
    font-size: var(--text-xs);
    transition: background var(--transition-fast);
  }
  .unfollow-btn:hover:not(:disabled) { background: var(--color-danger-hover); }
  .unfollow-btn:disabled { opacity: 0.4; cursor: default; }
</style>
