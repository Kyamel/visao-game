<script lang="ts">
  import LeaderboardTable from '$lib/components/LeaderboardTable.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import type { LeaderboardMode, LeaderboardResponse, TableRow } from '$lib/types';

  let mode = $state<LeaderboardMode>('arcade');
  let version = $state('');
  let loading = $state(true);
  let errorMsg = $state('');
  let rows = $state<TableRow[]>([]);
  let total = $state(0);
  let page = $state(1);
  let availableVersions = $state<string[]>([]);
  const perPage = 50;

  async function load() {
    loading = true;
    errorMsg = '';
    try {
      const search = new URLSearchParams({
        mode,
        page: String(page)
      });
      if (version) search.set('version', version);

      const res = await fetch(`/api/leaderboard?${search.toString()}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data: LeaderboardResponse = await res.json();

      availableVersions = data.availableVersions;
      if (!version) version = data.version;
      total = data.total;
      rows = data.entries.map((entry) => ({
        rank: entry.rank,
        playerId: entry.playerId,
        playerName: entry.name,
        course: entry.course,
        score: entry.score,
        verified: entry.verified,
        institutional: entry.institutional,
        runId: entry.runId,
        engineVersion: entry.engineVersion,
        leaderboardVersion: entry.leaderboardVersion,
        leaderboardKind: entry.leaderboardKind
      }));
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  function setMode(nextMode: LeaderboardMode) {
    mode = nextMode;
    page = 1;
  }

  function handlePageChange(nextPage: number) {
    page = nextPage;
  }

  $effect(() => {
    void mode;
    void page;
    void version;
    load();
  });
</script>

<svelte:head>
  <title>Leaderboard — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Ranking da campanha"
    title="Leaderboards"
    description="Arcade com runs anônimas, rankeado por conta autenticada e institucional para contas verificadas da UFOP."
  />

  <Panel>
    <div class="filters">
      <div class="btn-group">
        <button class:active={mode === 'arcade'} onclick={() => setMode('arcade')}>Arcade</button>
        <button class:active={mode === 'ranked'} onclick={() => setMode('ranked')}>Rankeada</button>
        <button class:active={mode === 'institutional'} onclick={() => setMode('institutional')}>Institucional</button>
      </div>

      <label class="field">
        <span>Versão</span>
        <select bind:value={version}>
          {#each availableVersions as item (item)}
            <option value={item}>{item}</option>
          {/each}
        </select>
      </label>
    </div>
  </Panel>

  {#if loading}
    <Panel><p class="muted">Carregando leaderboard…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else}
    <LeaderboardTable
      {rows}
      {total}
      {page}
      {perPage}
      onPageChange={handlePageChange}
      title={mode === 'arcade'
        ? 'Placares gerais estilo arcade'
        : mode === 'ranked'
          ? 'Melhores contas autenticadas'
          : 'Melhores contas UFOP verificadas'}
    />
  {/if}
</PageSection>

<style>
  .muted { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

  .filters {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: var(--space-lg);
    flex-wrap: wrap;
  }

  .btn-group { display: flex; gap: var(--space-sm); flex-wrap: wrap; }
  .btn-group button {
    border: 1px solid var(--color-brand-alpha-30);
    background: var(--color-surface);
    color: var(--color-muted);
    padding: 12px var(--space-md);
    border-radius: var(--radius-full);
    font-weight: var(--fw-bold);
    cursor: pointer;
    transition: background var(--transition-fast), color var(--transition-fast);
  }
  .btn-group button.active { background: var(--color-brand); color: var(--color-on-brand); }

  .field { display: grid; gap: var(--space-sm); min-width: 220px; }
  .field span { font-size: var(--text-base); color: var(--color-muted); }
  .field select {
    width: 100%;
    min-height: 48px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: 0 14px;
    background: var(--color-input-bg);
    color: var(--color-text);
  }
</style>
