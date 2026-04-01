<script lang="ts">
  import { onMount } from 'svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import { resolve } from '$app/paths';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import StatusChip from '$lib/components/StatusChip.svelte';
  import type { FollowerEntry } from '$lib/types';

  let myPlayerId = $state<string | null>(null);
  let followers = $state<FollowerEntry[]>([]);
  let loading = $state(true);
  let errorMsg = $state('');
  let followLoadingId = $state<string | null>(null);

  async function load() {
    loading = true;
    errorMsg = '';
    followers = [];
    const pid = myPlayerId;
    if (!pid) { loading = false; return; }
    try {
      const res = await fetch(`/api/followed?followedId=${pid}&viewerId=${pid}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data = await res.json() as { followers: FollowerEntry[] };
      followers = data.followers;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  function fmtDate(iso: string) {
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  async function followBack(targetId: string) {
    if (!myPlayerId) return;
    followLoadingId = targetId;
    try {
      const res = await fetch('/api/follow', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ followerId: myPlayerId, followedId: targetId })
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      followers = followers.map((f) => f.playerId === targetId ? { ...f, isFollowing: true } : f);
    } catch (err) {
      console.warn('Falha ao seguir de volta.', err);
    } finally {
      followLoadingId = null;
    }
  }

  onMount(() => {
    myPlayerId = localStorage.getItem('vj_player_id');
    void load();
  });
</script>

<svelte:head>
  <title>Seguidores — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Comunidade"
    title="Seguidores"
    description="Jogadores que seguem o seu perfil."
  />

  {#if !myPlayerId && !loading}
    <Panel>
      <div class="empty-state">
        <p>Você precisa jogar pelo menos uma partida para ter seguidores.</p>
        <Button href="/play">Jogar agora →</Button>
      </div>
    </Panel>
  {:else if loading}
    <Panel><p class="muted">Carregando…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else if followers.length === 0}
    <Panel>
      <p class="muted">Ainda não tem seguidores. Compartilhe seu perfil e pontue alto!</p>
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
              <th>Segue desde</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each followers as entry (entry.playerId)}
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
                  {#if entry.playerId !== myPlayerId}
                    <button
                      class={`follow-btn${entry.isFollowing ? ' follow-btn--active' : ''}`}
                      disabled={entry.isFollowing || followLoadingId === entry.playerId}
                      onclick={() => followBack(entry.playerId)}
                      title={entry.isFollowing ? 'Você já segue' : 'Seguir de volta'}
                    >
                      {entry.isFollowing ? 'Seguindo' : 'Seguir de volta'}
                    </button>
                  {/if}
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

  .follow-btn {
    border: none;
    border-radius: var(--radius-sm);
    padding: 6px var(--space-sm);
    background: var(--color-brand);
    color: var(--color-brand-dark);
    font-size: var(--text-xs);
    font-weight: var(--fw-700);
    cursor: pointer;
    transition: filter var(--transition-fast);
  }

  .follow-btn:hover:not(:disabled) {
    filter: brightness(1.05);
  }

  .follow-btn--active {
    background: var(--color-muted-bg);
    color: var(--color-muted);
    cursor: default;
  }

  .follow-btn:disabled {
    opacity: 0.7;
  }
</style>
