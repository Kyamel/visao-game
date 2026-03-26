<script lang="ts">
  import { page } from '$app/state';
  import Panel from '$lib/components/Panel.svelte';
  import StatGrid from '$lib/components/StatGrid.svelte';
  import RunHistoryTable from '$lib/components/RunHistoryTable.svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import type { PlayerProfile, PaginatedRuns } from '$lib/types';

  interface ProfileWithFollow extends PlayerProfile {
    isFollowing: boolean;
  }

  const playerId = $derived(page.params.playerId);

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
    } catch {
      // silent fail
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

  $effect(() => {
    myPlayerId = localStorage.getItem('vj_player_id');
    void playerId;
    runsPage = 1;
    loadProfile();
    loadRuns();
  });

  $effect(() => {
    void runsPage;
    loadRuns();
  });
</script>

<svelte:head>
  <title>{profile?.name ?? 'Perfil'} — Visão Júnior</title>
</svelte:head>

<section class="section container">
  {#if profileLoading}
    <Panel><p class="muted">Carregando perfil…</p></Panel>
  {:else if profileError}
    <Panel variant="error"><p class="danger">{profileError}</p></Panel>
  {:else if profile}
    <div class="stack">
      <Panel>
        <p class="eyebrow">Perfil do jogador</p>
        <h2>{profile.name}</h2>
        <p class="course">
          {COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
          {#if profile.verified}
            <span class="chip chip--verified" style="margin-left:8px">Institucional UFOP</span>
          {/if}
        </p>

        <StatGrid {stats} />

        {#if myPlayerId && myPlayerId !== playerId}
          <button
            class="btn {profile.isFollowing ? 'btn--secondary' : 'btn--primary'} follow-btn"
            disabled={followLoading}
            onclick={toggleFollow}
          >
            {profile.isFollowing ? 'Deixar de seguir' : '+ Seguir'}
          </button>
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
    </div>
  {/if}
</section>

<style>
  .muted  { color: var(--color-muted); }
  .danger { color: var(--color-danger); }

  .stack { display: flex; flex-direction: column; gap: var(--space-md); }

  .course { color: var(--color-muted); margin: var(--space-xs) 0 0; }

  .follow-btn { margin-top: var(--space-md); }

  .section-title { margin: 0 0 var(--space-md); }
</style>
