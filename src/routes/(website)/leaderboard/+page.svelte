<script lang="ts">
  import LeaderboardTable from '$lib/components/LeaderboardTable.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import { COURSES, COURSE_LABELS as courseLabels } from '$lib/constants';
  import type { LeaderboardResponse, TableRow } from '$lib/types';

  let mode = $state<'geral' | 'institucional' | 'curso'>('geral');
  let course = $state(COURSES[0]);
  let loading = $state(true);
  let errorMsg = $state('');
  let rows = $state<TableRow[]>([]);
  let total = $state(0);
  let page = $state(1);
  const perPage = 50;

  async function load() {
    loading = true;
    errorMsg = '';
    try {
      const apiMode = mode === 'institucional' ? 'verificado' : 'geral';
      const res = await fetch(`/api/leaderboard?mode=${apiMode}&page=${page}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data: LeaderboardResponse = await res.json();
      total = data.total ?? 0;

      if (mode === 'curso') {
        const courseData = data.courses?.find((c) => c.course === course);
        rows = (courseData?.top ?? []).map((p) => ({
          rank: p.rank,
          playerId: p.playerId,
          playerName: p.name,
          course,
          score: p.score,
          verifiedInstitutionalEmail: p.verified,
          runId: p.runId,
          engineVersion: p.engineVersion
        }));
      } else {
        rows = data.individual.map((p) => ({
          rank: p.rank,
          playerId: p.playerId,
          playerName: p.name,
          course: p.course,
          score: p.score,
          verifiedInstitutionalEmail: p.verified,
          runId: p.runId,
          engineVersion: p.engineVersion
        }));
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  function setMode(m: typeof mode) { mode = m; page = 1; }
  function setCourse(c: typeof course) { course = c; page = 1; }
  function handlePageChange(p: number) { page = p; }

  $effect(() => {
    void mode;
    void course;
    void page;
    load();
  });
</script>

<svelte:head>
  <title>Leaderboard — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Ranking da campanha"
    title="Leaderboard"
    description="Ranking geral, institucional verificado e por curso."
  />

  <Panel>
    <div class="filters">
      <div class="btn-group">
        <button class:active={mode === 'geral'}         onclick={() => setMode('geral')}>Geral</button>
        <button class:active={mode === 'institucional'} onclick={() => setMode('institucional')}>Institucional verificado</button>
        <button class:active={mode === 'curso'}         onclick={() => setMode('curso')}>Por curso</button>
      </div>

      {#if mode === 'curso'}
        <label class="field">
          <span>Curso</span>
          <select onchange={(e) => setCourse((e.target as HTMLSelectElement).value as typeof course)} value={course}>
            {#each COURSES as c (c)}
              <option value={c}>{courseLabels[c]}</option>
            {/each}
          </select>
        </label>
      {/if}
    </div>
  </Panel>

  {#if loading}
    <Panel><p class="muted">Carregando ranking…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else}
    <LeaderboardTable
      {rows}
      {total}
      {page}
      {perPage}
      onPageChange={mode === 'curso' ? undefined : handlePageChange}
      title={mode === 'curso'
        ? `Top ${courseLabels[course]}`
        : mode === 'institucional'
        ? 'Top institucional verificado'
        : 'Top geral'}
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
