<script lang="ts">
  import { COURSE_LABELS } from '$lib/constants';
  import type { PlayerProfile, PaginatedRuns } from '$lib/types';

  let playerId = $state<string | null>(null);
  let profile = $state<PlayerProfile | null>(null);
  let loading = $state(true);
  let errorMsg = $state('');

  let runsLoading = $state(false);
  let runsError = $state('');
  let runs = $state<PaginatedRuns | null>(null);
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
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function fmtDate(iso: string) {
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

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

  {#if loading}
    <div class="panel"><p>Carregando perfil…</p></div>
  {:else if errorMsg}
    <div class="panel" style="border-color:rgba(255,80,80,.3)"><p style="color:#c0392b">{errorMsg}</p></div>
  {:else if !playerId || !profile}
    <div class="panel">
      <p>Você ainda não jogou ou não salvou um score.
        <a href="/play" class="btn btn--primary" style="margin-left:12px">Jogar agora →</a>
      </p>
    </div>
  {:else}
    <div class="panel">
      <div class="profile-head">
        <div>
          <h2>{profile.name}</h2>
          <p style="color:var(--color-muted); margin:4px 0 0">
            {COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
            {#if profile.verified}
              <span class="chip chip--verified" style="margin-left:8px">Institucional UFOP</span>
            {/if}
          </p>
          <div class="stats-grid">
            <div class="stat-card">
              <span class="stat-value">#{profile.rankGeral}</span>
              <span class="stat-label">Rank geral</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">{profile.bestScore.toLocaleString('pt-BR')}</span>
              <span class="stat-label">Melhor score</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">{Math.round(profile.avgScore).toLocaleString('pt-BR')}</span>
              <span class="stat-label">Score médio</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">{fmtDuration(profile.totalPlaytimeSecs)}</span>
              <span class="stat-label">Tempo total</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">{profile.playCount}</span>
              <span class="stat-label">Partidas</span>
            </div>
          </div>

          {#if !profile.verified}
            <div class="session-card" style="margin-top:16px">
              <p>
                <strong>Quer aparecer no ranking institucional?</strong>
                Jogue com seu e-mail <code style="color:var(--color-brand)">@ufop.edu.br</code>
                para competir no ranking da UFOP.
              </p>
              <a href="/play" class="btn btn--primary" style="margin-top:10px; display:inline-flex">
                Jogar e verificar e-mail
              </a>
            </div>
          {/if}
        </div>
      </div>
    </div>

    <!-- Run history -->
    <div class="panel" style="margin-top:16px">
      <h3 style="margin:0 0 16px">Histórico de partidas</h3>

      {#if runsLoading}
        <p style="color:var(--color-muted)">Carregando partidas…</p>
      {:else if runsError}
        <p style="color:#c0392b">{runsError}</p>
      {:else if !runs || runs.runs.length === 0}
        <p style="color:var(--color-muted)">Nenhuma partida encontrada.</p>
      {:else}
        <div class="table-shell">
          <table class="leaderboard-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Score</th>
                <th>Duração</th>
                <th>Fim</th>
                <th>Data</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {#each runs.runs as run, i (run.id)}
                <tr>
                  <td style="color:var(--color-muted)">{(runsPage - 1) * 50 + i + 1}</td>
                  <td><strong>{run.score.toLocaleString('pt-BR')}</strong></td>
                  <td style="color:var(--color-muted)">{fmtDuration(run.durationSecs)}</td>
                  <td style="color:var(--color-muted); font-size:.85rem">{run.endReason}</td>
                  <td style="color:var(--color-muted); font-size:.85rem">{fmtDate(run.finishedAt)}</td>
                  <td>
                    <a href="/replay/{run.id}" class="replay-btn" title="Ver replay">▶</a>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        {#if runs.total > 50}
          {@const totalPages = Math.ceil(runs.total / 50)}
          <div class="pagination">
            <button disabled={runsPage <= 1} onclick={() => runsPage--}>← Anterior</button>
            <span>Página {runsPage} de {totalPages}</span>
            <button disabled={runsPage >= totalPages} onclick={() => runsPage++}>Próxima →</button>
          </div>
        {/if}
      {/if}
    </div>
  {/if}
</section>

<style>
  .stats-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 12px;
  }
  .stat-card {
    background: rgba(255,255,255,.05);
    border: 1px solid rgba(255,255,255,.08);
    border-radius: 10px;
    padding: 10px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 90px;
  }
  .stat-value {
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--color-brand, #8db34b);
  }
  .stat-label {
    font-size: .75rem;
    color: var(--color-muted);
    margin-top: 2px;
  }
  .pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 16px 0 4px;
    font-size: .9rem;
    color: var(--color-muted);
  }
  .pagination button {
    background: rgba(255,255,255,.06);
    border: 1px solid rgba(255,255,255,.1);
    border-radius: 8px;
    color: var(--color-text, #ddecc8);
    padding: 6px 14px;
    cursor: pointer;
  }
  .pagination button:disabled { opacity: .35; cursor: default; }
</style>
