<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import PageSection from '$lib/components/layout/PageSection.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import SectionHeading from '$lib/components/layout/SectionHeading.svelte';
  import StatGrid from '$lib/components/data/StatGrid.svelte';
  import RunHistoryTable from '$lib/components/data/RunHistoryTable.svelte';
  import StatusChip from '$lib/components/ui/StatusChip.svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import { fetchAuthSession } from '$lib/client/auth';
  import type { AuthPlayer, PlayerProfile, PaginatedRuns } from '$lib/types';
import { formatScore, formatDate } from '$lib/client/format';

  let authPlayer = $state<AuthPlayer | null>(null);
  let profile = $state<PlayerProfile | null>(null);
  let loading = $state(true);
  let errorMsg = $state('');

  let runs = $state<PaginatedRuns | null>(null);
  let runsLoading = $state(false);
  let runsError = $state('');
  let runsPage = $state(1);

  async function loadProfile() {
    loading = true;
    errorMsg = '';
    try {
      const session = await fetchAuthSession();
      authPlayer = session.player;
      if (!session.player) {
        profile = null;
        return;
      }

      localStorage.setItem('vj_player_id', session.player.id);
      const res = await fetch(`/api/player/${session.player.id}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      profile = await res.json() as PlayerProfile;
      await loadRuns(session.player.id, runsPage);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  async function loadRuns(playerId = authPlayer?.id, page = runsPage) {
    if (!playerId) return;
    runsLoading = true;
    runsError = '';
    try {
      const res = await fetch(`/api/player/${playerId}/runs?page=${page}&perPage=50`);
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
    { value: profile.rankRanked ? `#${profile.rankRanked}` : '—',          label: 'Rank rankeado' },
    { value: profile.rankInstitutional ? `#${profile.rankInstitutional}` : '—', label: 'Rank institucional' },
    { value: formatScore(profile.bestScore),                    label: 'Melhor score' },
    { value: formatScore(Math.round(profile.avgScore)),         label: 'Score medio' },
    { value: fmtDuration(profile.totalPlaytimeSecs),                       label: 'Tempo total' },
    { value: String(profile.playCount),                                    label: 'Partidas' }
  ] : []);

  onMount(() => {
    void loadProfile();
  });
</script>

<svelte:head>
  <title>Minha conta — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Minha conta"
    title="Seu perfil autenticado"
    description="Seu nome único, seu histórico de partidas e sua posição nos placares autenticados."
  />

  {#if loading}
    <Panel><p class="muted">Carregando conta…</p></Panel>
  {:else if errorMsg}
    <Panel variant="error"><p class="danger">{errorMsg}</p></Panel>
  {:else if !authPlayer || !profile}
    <Panel>
      <div class="empty-state">
        <p>Você ainda não está autenticado.</p>
        <Button href="/login">Entrar ou criar conta</Button>
      </div>
    </Panel>
  {:else}
    <Panel>
      <h2 class="profile-name">{profile.name}</h2>
      <div class="identity-line">
        <p class="course">
          {COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
        </p>
        <StatusChip variant="verified">Conta autenticada</StatusChip>
        {#if profile.institutional}
          <StatusChip variant="verified">UFOP verificado</StatusChip>
        {/if}
      </div>

      <p class="email-line">{profile.email ?? authPlayer.email ?? 'Sem email'}</p>

      <StatGrid {stats} />

      <div class="actions">
        <Button href="/following" variant="secondary">Seguindo</Button>
        <Button href="/followed" variant="secondary">Seguidores</Button>
        <Button href={`/player/${authPlayer.id}`} variant="secondary">Perfil público</Button>
        <Button href="/sessions" variant="secondary">Sessões e dispositivos</Button>
        {#if !profile.emailVerified}
          <Button href="/verify" variant="secondary">Verificar email</Button>
        {/if}
      </div>
    </Panel>

    <Panel>
      <h3 class="section-title">Histórico de partidas</h3>
      <RunHistoryTable
        {runs}
        page={runsPage}
        perPage={50}
        loading={runsLoading}
        error={runsError}
        onPageChange={(p) => {
          runsPage = p;
          void loadRuns(authPlayer?.id, p);
        }}
      />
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

  .course,
  .email-line {
    color: var(--color-muted);
    margin: 0;
  }

  .actions {
    display: flex;
    gap: var(--space-sm);
    flex-wrap: wrap;
    margin-top: var(--space-md);
  }

  .section-title { margin: 0 0 var(--space-md); }
</style>
