<script lang="ts">
  import LeaderboardTable from '$lib/components/LeaderboardTable.svelte';
  import { COURSES, COURSE_LABELS as courseLabels } from '$lib/constants';
  import type { LeaderboardResponse, TableRow } from '$lib/types';

  let mode = $state<'geral' | 'institucional' | 'curso'>('geral');
  let course = $state(COURSES[0]);
  let loading = $state(true);
  let errorMsg = $state('');
  let rows = $state<TableRow[]>([]);

  async function load() {
    loading = true;
    errorMsg = '';
    try {
      const apiMode = mode === 'institucional' ? 'verificado' : 'geral';
      const res = await fetch(`/api/leaderboard?mode=${apiMode}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data: LeaderboardResponse = await res.json();

      if (mode === 'curso') {
        const courseData = data.courses?.find((c) => c.course === course);
        rows = (courseData?.top ?? []).map((p) => ({
          rank: p.rank,
          playerName: p.name,
          course,
          score: p.score,
          verifiedInstitutionalEmail: p.verified,
          runId: p.runId
        }));
      } else {
        rows = data.individual.map((p) => ({
          rank: p.rank,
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

  $effect(() => {
    void mode;
    void course;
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
      <button class:active={mode === 'geral'}         onclick={() => (mode = 'geral')}>Geral</button>
      <button class:active={mode === 'institucional'} onclick={() => (mode = 'institucional')}>Institucional verificado</button>
      <button class:active={mode === 'curso'}         onclick={() => (mode = 'curso')}>Por curso</button>
    </div>

    {#if mode === 'curso'}
      <label class="field">
        <span>Curso</span>
        <select bind:value={course}>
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
      title={mode === 'curso'
        ? `Top ${courseLabels[course]}`
        : mode === 'institucional'
        ? 'Top institucional verificado'
        : 'Top geral'}
    />
  {/if}
</section>
