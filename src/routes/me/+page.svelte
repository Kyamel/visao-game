<script lang="ts">
  import Panel from '$lib/components/Panel.svelte';
  import StatGrid from '$lib/components/StatGrid.svelte';
  import RunHistoryTable from '$lib/components/RunHistoryTable.svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import type { PlayerProfile, PaginatedRuns } from '$lib/types';

  let playerId = $state<string | null>(null);
  let profile = $state<PlayerProfile | null>(null);
  let loading = $state(true);
  let errorMsg = $state('');

  let runs = $state<PaginatedRuns | null>(null);
  let runsLoading = $state(false);
  let runsError = $state('');
  let runsPage = $state(1);

  async function loadProfile() {
    if (!playerId) { loading = false; return; }
    loading = true;
    errorMsg = '';
    try {
      const res = await fetch(`/api/player/${playerId}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      profile = await res.json() as PlayerProfile;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  async function loadRuns() {
    if (!playerId) return;
    runsLoading = true;
    runsError = '';
    try {
      const res = await fetch(`/api/player/${playerId}/runs?page=${runsPage}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      runs = await res.json() as PaginatedRuns;
    } catch (err) {
      runsError = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      runsLoading = false;
    }
  }

  function fmtDuration(secs: number) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${secs % 60}s`;
    return `${secs}s`;
  }

  const stats = $derived(profile ? [
    { value: `#${profile.rankGeral}`,                                 label: 'Rank geral'  },
    { value: profile.bestScore.toLocaleString('pt-BR'),               label: 'Melhor score' },
    { value: Math.round(profile.avgScore).toLocaleString('pt-BR'),    label: 'Score médio'  },
    { value: fmtDuration(profile.totalPlaytimeSecs),                  label: 'Tempo total'  },
    { value: String(profile.playCount),                               label: 'Partidas'     },
  ] : []);

  $effect(() => {
    playerId = localStorage.getItem('vj_player_id');
    loadProfile();
    loadRuns();
  });

  $effect(() => {
    void runsPage;
    loadRuns();
  });
</script>

<svelte:head>
  <title>Meu perfil — Visão Júnior</title>
</svelte:head>

<section class="section container">
  <div class="section-heading">
    <div>
      <p class="eyebrow">Meu perfil</p>
      <h1>Seu resultado na campanha.</h1>
      <p>Seu último score registrado e posição no ranking.</p>
    </div>
  </div>

  <div class="stack">
    {#if loading}
      <Panel><p class="muted">Carregando perfil…</p></Panel>
    {:else if errorMsg}
      <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
    {:else if !playerId || !profile}
      <Panel>
        <p>Você ainda não jogou ou não salvou um score.
          <a href="/play" class="btn btn--primary" style="margin-left:12px">Jogar agora →</a>
        </p>
      </Panel>
    {:else}
      <Panel>
        <h2>{profile.name}</h2>
        <p class="course">
          {COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
          {#if profile.verified}
            <span class="chip chip--verified" style="margin-left:8px">Institucional UFOP</span>
          {/if}
        </p>

        <StatGrid {stats} />

        <div class="actions">
          <a href="/following" class="btn btn--secondary">👥 Seguindo</a>
          <a href="/player/{playerId}" class="btn btn--secondary">Ver perfil público</a>
        </div>

        {#if !profile.verified}
          <div class="upsell">
            <p>
              <strong>Quer aparecer no ranking institucional?</strong>
              Jogue com seu e-mail <code>@ufop.edu.br</code> para competir no ranking da UFOP.
            </p>
            <a href="/play" class="btn btn--primary">Jogar e verificar e-mail</a>
          </div>
        {/if}
      </Panel>

      <Panel>
        <h3 class="section-title">Histórico de partidas</h3>
        <RunHistoryTable
          {runs}
          page={runsPage}
          loading={runsLoading}
          error={runsError}
          onPageChange={(p) => runsPage = p}
        />
      </Panel>
    {/if}
  </div>
</section>

<style>
  .muted  { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

  .stack { display: flex; flex-direction: column; gap: var(--space-md); }

  .course { color: var(--color-muted); margin: var(--space-xs) 0 0; }

  .actions {
    display: flex;
    gap: var(--space-sm);
    flex-wrap: wrap;
    margin-top: var(--space-md);
  }

  .upsell {
    margin-top: var(--space-md);
    border-radius: var(--radius);
    background: var(--color-surface-alt);
    padding: var(--space-md);
  }
  .upsell code { color: var(--color-brand); }

  .section-title { margin: 0 0 var(--space-md); }
</style>
