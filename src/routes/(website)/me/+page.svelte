<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import StatGrid from '$lib/components/StatGrid.svelte';
  import RunHistoryTable from '$lib/components/RunHistoryTable.svelte';
  import StatusChip from '$lib/components/StatusChip.svelte';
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

<PageSection>
  <SectionHeading
    eyebrow="Meu perfil"
    title="Seu resultado na campanha."
    description="Seu último score registrado e posição no ranking."
  />

  {#if loading}
    <Panel><p class="muted">Carregando perfil…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else if !playerId || !profile}
    <Panel>
      <div class="empty-state">
        <p>Você ainda não jogou ou não salvou um score.</p>
        <Button href="/play">Jogar agora →</Button>
      </div>
    </Panel>
  {:else}
    <Panel>
      <h2 class="profile-name">{profile.name}</h2>
      <div class="identity-line">
        <p class="course">
          {COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
        </p>
        {#if profile.verified}
          <StatusChip variant="verified">Institucional UFOP</StatusChip>
        {/if}
      </div>

      <StatGrid {stats} />

      <div class="actions">
        <Button href="/following" variant="secondary">📌 Seguindo</Button>
        <Button href="/followed" variant="secondary">👥 Seguidores</Button>
        <Button href="/player/{playerId}" variant="secondary">🌐 Perfil público</Button>
      </div>follo

      {#if !profile.verified}
        <div class="upsell">
          <p>
            <strong>Quer aparecer no ranking institucional?</strong>
            Jogue com seu e-mail <code>@ufop.edu.br</code> para competir no ranking da UFOP.
          </p>
          <Button href="/play">Jogar e verificar e-mail</Button>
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

  .empty-state p,
  .upsell p {
    margin: 0;
  }

  .profile-name {
    margin: 0;
  }

  .identity-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm);
    margin-top: var(--space-xs);
  }

  .course { color: var(--color-muted); margin: 0; }

  .actions {
    display: flex;
    gap: var(--space-sm);
    flex-wrap: wrap;
    margin-top: var(--space-md);
  }

  .upsell {
    margin-top: var(--space-md);
    display: grid;
    gap: var(--space-md);
    border-radius: var(--radius);
    background: var(--color-surface-alt);
    padding: var(--space-md);
  }
  .upsell code { color: var(--color-brand); }

  .section-title { margin: 0 0 var(--space-md); }
</style>
