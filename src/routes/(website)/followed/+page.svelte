<script lang="ts">
  import { onMount } from 'svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import { resolve } from '$app/paths';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import StatusChip from '$lib/components/StatusChip.svelte';
  import { fetchAuthSession } from '$lib/client/auth';
  import type { AuthPlayer, FollowerEntry } from '$lib/types';

  let authPlayer = $state<AuthPlayer | null>(null);
  let followers = $state<FollowerEntry[]>([]);
  let loading = $state(true);
  let errorMsg = $state('');
  let followLoadingId = $state<string | null>(null);

  async function load() {
    loading = true;
    errorMsg = '';
    followers = [];
    try {
      const session = await fetchAuthSession();
      authPlayer = session.player;
      if (!session.player) {
        return;
      }

      const res = await fetch('/api/followed');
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
    followLoadingId = targetId;
    try {
      const res = await fetch('/api/follow', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ followedId: targetId })
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      followers = followers.map((entry) => entry.playerId === targetId ? { ...entry, isFollowing: true } : entry);
    } catch (err) {
      console.warn('Falha ao seguir de volta.', err);
    } finally {
      followLoadingId = null;
    }
  }

  onMount(() => {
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
    description="Contas autenticadas que seguem o seu perfil."
  />

  {#if !authPlayer && !loading}
    <Panel>
      <div class="empty-state">
        <p>Você precisa entrar na sua conta para ver seguidores.</p>
        <Button href="/auth">Entrar agora</Button>
      </div>
    </Panel>
  {:else if loading}
    <Panel><p class="muted">Carregando…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else if followers.length === 0}
    <Panel>
      <p class="muted">Ainda não tem seguidores. Compartilhe seu perfil e pontue alto.</p>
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
                <td class="muted sm">{COURSE_LABELS[entry.course] ?? entry.course}</td>
                <td>
                  <StatusChip variant={entry.institutional ? 'verified' : 'default'}>
                    {entry.institutional ? 'Conta UFOP' : 'Conta'}
                  </StatusChip>
                </td>
                <td><strong>{entry.score.toLocaleString('pt-BR')}</strong></td>
                <td class="muted sm">{fmtDate(entry.followedAt)}</td>
                <td>
                  {#if entry.playerId !== authPlayer?.id}
                    <button
                      class={`follow-btn${entry.isFollowing ? ' follow-btn--active' : ''}`}
                      disabled={entry.isFollowing || followLoadingId === entry.playerId}
                      onclick={() => entry.playerId && followBack(entry.playerId)}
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

  .follow-btn {
    border: none;
    border-radius: var(--radius-sm);
    padding: 6px var(--space-sm);
    background: var(--color-brand);
    color: var(--color-brand-dark);
    font-size: var(--text-xs);
    font-weight: var(--fw-700);
    cursor: pointer;
  }

  .follow-btn--active {
    background: var(--color-muted-bg);
    color: var(--color-muted);
    cursor: default;
  }
</style>
