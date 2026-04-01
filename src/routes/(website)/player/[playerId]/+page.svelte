<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import Button from '$lib/components/Button.svelte';
  import PageSection from '$lib/components/PageSection.svelte';
  import Panel from '$lib/components/Panel.svelte';
  import SectionHeading from '$lib/components/SectionHeading.svelte';
  import StatGrid from '$lib/components/StatGrid.svelte';
  import RunHistoryTable from '$lib/components/RunHistoryTable.svelte';
  import StatusChip from '$lib/components/StatusChip.svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import type { PlayerProfile, PaginatedRuns } from '$lib/types';

  interface ProfileWithFollow extends PlayerProfile {
    isFollowing: boolean;
  }

  let playerId = $state('');

  let myPlayerId = $state<string | null>(null);
  let profile = $state<ProfileWithFollow | null>(null);
  let profileLoading = $state(true);
  let profileError = $state('');

  let runs = $state<PaginatedRuns | null>(null);
  let runsLoading = $state(false);
  let runsError = $state('');
  let runsPage = $state(1);

  let followLoading = $state(false);

  async function loadProfile() {
    profileLoading = true;
    profileError = '';
    profile = null;
    const viewerId = myPlayerId ?? '';
    try {
      const res = await fetch(`/api/player/${playerId}${viewerId ? `?viewerId=${viewerId}` : ''}`);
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
    if (!myPlayerId || !profile) return;
    followLoading = true;
    const method = profile.isFollowing ? 'DELETE' : 'POST';
    try {
      const res = await fetch('/api/follow', {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ followerId: myPlayerId, followedId: playerId })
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
    { value: `#${profile.rankGeral}`,                                 label: 'Rank geral'   },
    { value: profile.bestScore.toLocaleString('pt-BR'),               label: 'Melhor score' },
    { value: Math.round(profile.avgScore).toLocaleString('pt-BR'),    label: 'Score médio'  },
    { value: fmtDuration(profile.totalPlaytimeSecs),                  label: 'Tempo total'  },
    { value: String(profile.playCount),                               label: 'Partidas'     },
    { value: String(profile.followerCount),                           label: 'Seguidores'   },
  ] : []);

  function handleRunsPageChange(p: number) {
    runsPage = p;
    loadRuns();
  }

  onMount(() => {
    myPlayerId = localStorage.getItem('vj_player_id');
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
    description="Histórico de partidas, seguidores e melhor score dentro da campanha."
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
        {#if profile.verified}
          <StatusChip variant="verified">Institucional UFOP</StatusChip>
        {/if}
      </div>

      <StatGrid {stats} />

      {#if myPlayerId && myPlayerId === playerId}
        <div class="follow-links">
          <Button href="/followed" variant="secondary">Ver seguidores</Button>
        </div>
      {/if}

      {#if myPlayerId && myPlayerId !== playerId}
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
  .muted  { color: var(--color-muted); }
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
