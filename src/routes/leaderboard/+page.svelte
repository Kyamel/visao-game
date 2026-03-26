<script lang="ts">
  import LeaderboardTable from '$lib/components/LeaderboardTable.svelte';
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
          runId: p.runId
        }));
      } else {
        rows = data.individual.map((p) => ({
          rank: p.rank,
          playerId: p.playerId,
          playerName: p.name,
          course: p.course,
          score: p.score,
          verifiedInstitutionalEmail: p.verified,
          runId: p.runId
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

<section class="section container">
  <div class="section-heading">
    <div>
      <p class="eyebrow">Ranking da campanha</p>
      <h1>Leaderboard</h1>
      <p>Ranking geral, institucional verificado e por curso.</p>
    </div>
  </div>

  <div class="panel filters-panel">
    <div class="button-group">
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

  {#if loading}
    <div class="panel"><p>Carregando ranking…</p></div>
  {:else if errorMsg}
    <div class="panel" style="border-color:rgba(255,80,80,.3)"><p style="color:#c0392b">{errorMsg}</p></div>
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
</section>
