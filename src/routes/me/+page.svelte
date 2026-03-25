<script lang="ts">
  import { COURSE_LABELS } from '$lib/constants';
  import type { MeResponse } from '$lib/types';

  interface ProfileData extends MeResponse {
    playerName: string;
  }

  let profile = $state<ProfileData | null>(null);
  let loading = $state(true);
  let errorMsg = $state('');

  let lastRunId = $state<string | null>(null);

  async function load() {
    loading = true;
    errorMsg = '';
    try {
      const stored = localStorage.getItem('vj_last_run');
      if (!stored) { profile = null; return; }

      const { runId, playerName, course } = JSON.parse(stored) as {
        runId: string;
        playerName: string;
        course: string;
      };
      lastRunId = runId;

      const res = await fetch(`/api/leaderboard/me?runId=${encodeURIComponent(runId)}`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);

      const data: MeResponse = await res.json();
      profile = { ...data, playerName, course: data.course ?? course };
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
    } finally {
      loading = false;
    }
  }

  $effect(() => { load(); });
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
  {:else if !profile}
    <div class="panel">
      <p>Você ainda não jogou ou não salvou um score.
        <a href="/play" class="btn btn--primary" style="margin-left:12px">Jogar agora →</a>
      </p>
    </div>
  {:else}
    <div class="panel">
      <div class="profile-head">
        <div>
          <h2>{profile.name ?? profile.playerName}</h2>
          <p style="color:var(--color-muted); margin:4px 0 0">
            {COURSE_LABELS[profile.course] ?? profile.course}
          </p>
          <div class="stats-inline">
            <span class="chip chip--verified">Rank geral #{profile.rankGeral}</span>
            {#if profile.rankVerificado}
              <span class="chip chip--verified">Rank UFOP #{profile.rankVerificado}</span>
            {/if}
            <span class="chip">
              Melhor score {(profile.bestScore ?? 0).toLocaleString('pt-BR')}
            </span>
          </div>
          {#if lastRunId}
            <a href="/replay/{lastRunId}" class="btn btn--secondary" style="margin-top: 12px; display: inline-flex">
              ▶ Ver replay da última run
            </a>
          {/if}
        </div>
      </div>

      {#if !profile.verified}
        <div class="session-card">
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
  {/if}
</section>
