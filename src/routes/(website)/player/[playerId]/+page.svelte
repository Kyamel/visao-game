<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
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

  interface ProfileWithFollow extends PlayerProfile {
    isFollowing: boolean;
  }

  let playerId = $state('');
  let authPlayer = $state<AuthPlayer | null>(null);
  let profile = $state<ProfileWithFollow | null>(null);
  let profileLoading = $state(true);
  let profileError = $state('');

  let runs = $state<PaginatedRuns | null>(null);
  let runsLoading = $state(false);
  let runsError = $state('');
  let runsPage = $state(1);

  let followLoading = $state(false);

  async function loadSession() {
    const session = await fetchAuthSession();
    authPlayer = session.player;
    if (session.player) {
      localStorage.setItem('vj_player_id', session.player.id);
    }
  }

  async function loadProfile() {
    profileLoading = true;
    profileError = '';
    profile = null;
    try {
      const res = await fetch(`/api/player/${playerId}`);
      if (!res.ok) throw new Error(res.status === 404 ? 'Jogador não encontrado.' : `Erro ${res.status}`);
      profile = await res.json() as ProfileWithFollow;
    } catch (err) {
      profileError = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      profileLoading = false;
    }
  }

  async function loadRuns() {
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

  async function toggleFollow() {
    if (!authPlayer || !profile) return;
    followLoading = true;
    const method = profile.isFollowing ? 'DELETE' : 'POST';
    try {
      const res = await fetch('/api/follow', {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ followedId: playerId })
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      profile = {
        ...profile,
        isFollowing: !profile.isFollowing,
        followerCount: profile.followerCount + (profile.isFollowing ? -1 : 1)
      };
    } catch (err) {
      console.warn('Falha ao atualizar follow do jogador.', err);
    } finally {
      followLoading = false;
    }
  }

  function fmtDuration(secs: number) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  const stats = $derived(profile ? [
    { value: profile.rankRanked ? `#${profile.rankRanked}` : '—',                label: 'Rank rankeado' },
    { value: profile.rankInstitutional ? `#${profile.rankInstitutional}` : '—',  label: 'Rank institucional' },
    { value: formatScore(profile.bestScore),                           label: 'Melhor score' },
    { value: formatScore(Math.round(profile.avgScore)),                label: 'Score medio' },
    { value: fmtDuration(profile.totalPlaytimeSecs),                              label: 'Tempo total' },
    { value: String(profile.playCount),                                           label: 'Partidas' },
    { value: String(profile.followerCount),                                       label: 'Seguidores' }
  ] : []);

  function handleRunsPageChange(p: number) {
    runsPage = p;
    loadRuns();
  }

  onMount(() => {
    void loadSession();
    const unsub = page.subscribe(($page) => {
      const nextId = $page.params.playerId ?? '';
      if (nextId === playerId) return;
      playerId = nextId;
      runsPage = 1;
      loadProfile();
      loadRuns();
    });
    return () => unsub();
  });
</script>

<svelte:head>
  <title>{profile?.name ?? 'Perfil'} — Visão Júnior</title>
</svelte:head>

<PageSection>
  <SectionHeading
    eyebrow="Perfil do jogador"
    title="Perfil público"
    description="Melhor run autenticada, histórico de partidas e seguidores."
  />

  {#if profileLoading}
    <Panel><p class="muted">Carregando perfil…</p></Panel>
  {:else if profileError}
    <Panel variant="error"><p class="danger">{profileError}</p></Panel>
  {:else if profile}
    <Panel>
      <h2 class="profile-name">{profile.name}</h2>
      <div class="identity-line">
        <p class="course">
          {COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
        </p>
        <StatusChip variant="verified">Conta autenticada</StatusChip>
        {#if profile.institutional}
          <StatusChip variant="verified">UFOP</StatusChip>
        {/if}
      </div>

      <StatGrid {stats} />

      {#if authPlayer && authPlayer.id === playerId}
        <div class="follow-links">
          <Button href="/followed" variant="secondary">Ver seguidores</Button>
        </div>
      {/if}

      {#if authPlayer && authPlayer.id !== playerId}
        <div class="follow-btn">
          <Button
            variant={profile.isFollowing ? 'secondary' : 'primary'}
            disabled={followLoading}
            onclick={toggleFollow}
          >
            {profile.isFollowing ? 'Deixar de seguir' : '+ Seguir'}
          </Button>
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
        onPageChange={handleRunsPageChange}
      />
    </Panel>
  {/if}
</PageSection>

<style>
  .muted { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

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

  .follow-btn { margin-top: var(--space-md); }
  .follow-links { margin-top: var(--space-md); }

  .section-title { margin: 0 0 var(--space-md); }
</style>
