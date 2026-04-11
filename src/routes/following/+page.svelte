<script lang="ts">
  import { onMount } from 'svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import { resolve } from '$app/paths';
  import Button from '$lib/components/ui/Button.svelte';
  import PageSection from '$lib/components/layout/PageSection.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';
  import StatusChip from '$lib/components/ui/StatusChip.svelte';
  import { fetchAuthSession } from '$lib/client/auth';
  import type { AuthPlayer, FollowingEntry } from '$lib/types';
import { formatScore, formatDate } from '$lib/client/format';

  let authPlayer = $state<AuthPlayer | null>(null);
  let following = $state<FollowingEntry[]>([]);
  let loading = $state(true);
  let errorMsg = $state('');
  let unfollowingId = $state<string | null>(null);

  async function load() {
    loading = true;
    errorMsg = '';
    following = [];
    try {
      const session = await fetchAuthSession();
      authPlayer = session.player;
      if (!session.player) {
        return;
      }

      const res = await fetch('/api/following');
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
    unfollowingId = followedId;
    try {
      const res = await fetch('/api/follow', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ followedId })
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      following = following.filter((entry) => entry.playerId !== followedId);
    } catch (err) {
      console.warn('Falha ao deixar de seguir.', err);
    } finally {
      unfollowingId = null;
    }
  }

  function fmtDate(iso: string) {
    return formatDate(iso);
  }

  onMount(() => {
    void load();
  });
</script>

<svelte:head>
  <title>Seguindo — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Comunidade"
    title="Seguindo"
    description="Contas autenticadas que você segue, rankeadas pela melhor run."
  />

  {#if !authPlayer && !loading}
    <Panel>
      <div class="empty-state">
        <p>Você precisa entrar na sua conta para seguir outros jogadores.</p>
        <Button href="/login">Entrar agora</Button>
      </div>
    </Panel>
  {:else if loading}
    <Panel><p class="muted">Carregando…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else if following.length === 0}
    <Panel>
      <p class="muted">Você ainda não segue ninguém. Encontre jogadores no <a href={resolve('/leaderboard')}>leaderboard</a> e clique no perfil deles.</p>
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
                <td class="muted sm">{COURSE_LABELS[entry.course] ?? entry.course}</td>
                <td>
                  <StatusChip variant={entry.institutional ? 'verified' : 'default'}>
                    {entry.institutional ? 'Conta UFOP' : 'Conta'}
                  </StatusChip>
                </td>
                <td><strong>{formatScore(entry.score)}</strong></td>
                <td class="muted sm">{fmtDate(entry.followedAt)}</td>
                <td>
                  <button
                    class="unfollow-btn"
                    disabled={unfollowingId === entry.playerId}
                    onclick={() => entry.playerId && unfollow(entry.playerId)}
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
  .muted { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

  .empty-state {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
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
  }
</style>
