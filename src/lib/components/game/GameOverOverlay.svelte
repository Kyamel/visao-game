<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import { COURSE_LABELS, COURSES, type Course } from '$lib/constants';
  import { fetchAuthSession } from '$lib/client/auth';
  import { submitRun } from '../../../game/api/runClient';
  import type { GameOverData, SubmitRunResponse } from '../../../game/types';
  import type { AuthPlayer } from '$lib/types';
import { formatScore, formatDate } from '$lib/client/format';

  let {
    data,
    isPersonalBest,
    onrestart
  }: {
    data: GameOverData;
    isPersonalBest: boolean;
    onrestart: () => void;
  } = $props();

  function loadStoredPlayer(): { name: string; course: Course } {
    try {
      const stored = localStorage.getItem('vj_last_player');
      if (stored) {
        const parsed = JSON.parse(stored) as { name?: string; course?: Course };
        return {
          name: parsed.name ?? '',
          course: parsed.course && COURSES.includes(parsed.course) ? parsed.course : COURSES[0]
        };
      }
    } catch (err) {
      console.warn('Não foi possível ler dados locais do jogador.', err);
    }

    return {
      name: '',
      course: COURSES[0]
    };
  }

  const storedPlayer = loadStoredPlayer();

  let authPlayer = $state<AuthPlayer | null>(null);
  let authLoading = $state(true);
  let playerName = $state(storedPlayer.name);
  let playerCourse = $state<Course>(storedPlayer.course);
  let formError = $state('');
  let saveError = $state('');
  let isSaving = $state(false);
  let submitResult = $state<SubmitRunResponse['result'] | null>(null);
  const isInvalidRun = $derived(data.invalidRun === true);

  onMount(() => {
    void fetchAuthSession()
      .then(async (session) => {
        authPlayer = session.player;
        if (session.player) {
          localStorage.setItem('vj_player_id', session.player.id);
          if (!isInvalidRun && !submitResult && !isSaving) {
            await handleSubmit(session.player);
          }
        }
      })
      .catch((err) => {
        console.warn('Não foi possível carregar a sessão atual.', err);
      })
      .finally(() => {
        authLoading = false;
      });
  });

  async function handleSubmit(playerOverride: AuthPlayer | null = authPlayer) {
    formError = '';
    saveError = '';

    if (!playerOverride) {
      const name = playerName.trim();

      if (!name) {
        formError = 'Digite seu nome.';
        return;
      }

      if (!playerCourse) {
        formError = 'Selecione seu curso.';
        return;
      }

      localStorage.setItem('vj_last_player', JSON.stringify({ name, course: playerCourse }));
    }

    isSaving = true;

    try {
      const result = await submitRun({
        runId: data.runId,
        submitToken: data.submitToken,
        finalTick: data.finalTick,
        inputs: data.inputs,
        anonymousProfile: playerOverride
          ? null
          : {
              name: playerName.trim(),
              course: playerCourse
            },
        clientSummary: {
          score: data.score,
          durationMs: data.duration * 1000,
          reason: data.endReason
        }
      });

      if (!result.success || !result.validated || !result.result) {
        saveError = 'Score não aceito pelo servidor.';
        return;
      }

      submitResult = result.result;
      if (result.result.playerId) {
        localStorage.setItem('vj_player_id', result.result.playerId);
      }
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'Falha inesperada ao salvar.';
    } finally {
      isSaving = false;
    }
  }
</script>

<div class="overlay">
  <div class="card">
    <p class="eyebrow">Fim da run</p>
    <div class="score">{formatScore(data.score)}</div>
    <p class="meta">Pontos · {data.duration}s</p>

    {#if isPersonalBest}
      <div class="badge">Novo recorde local</div>
    {/if}

    <hr />

    {#if isInvalidRun}
      <div class="form-section">
        <p class="section-title">Run inválida</p>
        <p class="error">Debugger ativo, score não será enviado ao leaderboard.</p>
      </div>
    {:else if !submitResult}
      <div class="form-section">
        <p class="section-title">Salvar score</p>

        {#if authLoading}
          <p class="meta-copy">Verificando sessao…</p>
        {:else if authPlayer}
          <div class="account-box">
            <strong>{authPlayer.username}</strong>
            <p>{COURSE_LABELS[authPlayer.course] ?? authPlayer.course}</p>
            <p class="meta-copy">
              Esta run será salva automaticamente no arcade e também no leaderboard rankeado.
            </p>
          </div>
        {:else}
          <div class="anonymous-fields">
            <label>
              <span>Nome da run</span>
              <input
                type="text"
                maxlength="24"
                placeholder="Seu nome"
                bind:value={playerName}
                onkeydown={(event) => event.key === 'Enter' && void handleSubmit()}
              />
            </label>

            <label>
              <span>Curso</span>
              <select bind:value={playerCourse}>
                {#each COURSES as course (course)}
                  <option value={course}>{COURSE_LABELS[course]}</option>
                {/each}
              </select>
            </label>

            <div class="anonymous-copy">
              <p>Sem login, seu score entra apenas no leaderboard arcade como uma run anônima.</p>
              <Button href="/login" variant="secondary">Criar conta / entrar</Button>
            </div>
          </div>
        {/if}

        {#if formError}
          <p class="error">{formError}</p>
        {/if}

        {#if saveError}
          <p class="error">{saveError}</p>
        {/if}

        {#if !authPlayer}
          <Button size="xl" onclick={() => void handleSubmit()} disabled={isSaving || authLoading}>
            {isSaving ? 'Salvando score...' : 'Salvar score'}
          </Button>
        {:else}
          <p class="meta-copy autosave-status">
            {isSaving ? 'Salvando score automaticamente...' : 'Aguardando confirmacao do servidor...'}
          </p>
        {/if}
      </div>
    {:else}
      <div class="result-section">
        <div class="result-badges">
          <div class="rank">
            {submitResult.arcadeRank ? `#${submitResult.arcadeRank}` : '—'}
          </div>
          <p class="rank-label">Posicao no arcade</p>
        </div>

        {#if submitResult.leaderboardKind === 'authenticated'}
          <div class="summary-card">
            <p>
              Melhor rankeado:
              <strong>{submitResult.bestRankedScore?.toLocaleString('pt-BR') ?? '—'}</strong>
            </p>
            <p>
              Posicao rankeada:
              <strong>{submitResult.rankedRank ? `#${submitResult.rankedRank}` : '—'}</strong>
            </p>
            <p>
              Posicao institucional:
              <strong>{submitResult.institutionalRank ? `#${submitResult.institutionalRank}` : '—'}</strong>
            </p>
            {#if !submitResult.verified}
              <p class="meta-copy">
                Confirme seu email na sua conta para liberar o selo institucional quando aplicável.
              </p>
            {/if}
          </div>
        {/if}

        <div class="actions">
          <Button href="/leaderboard" size="xl">Ver leaderboard</Button>
          {#if submitResult.playerId}
            <Button href="/me" variant="secondary">Minha conta</Button>
          {/if}
        </div>
      </div>
    {/if}

    <button class="restart-button" onclick={onrestart}>Jogar de novo</button>
  </div>
</div>

<style>
  .overlay {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, #040b14 78%, transparent);
    padding: 20px;
  }

  .card {
    width: min(100%, 460px);
    display: grid;
    gap: 16px;
    padding: 24px;
    border-radius: 24px;
    background: #0b1524;
    color: #f4efe5;
    border: 1px solid rgba(255, 255, 255, 0.08);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
  }

  .eyebrow,
  .meta,
  .meta-copy,
  .rank-label,
  .anonymous-copy p {
    margin: 0;
    color: rgba(244, 239, 229, 0.72);
  }

  .eyebrow {
    text-transform: uppercase;
    letter-spacing: 0.12em;
    font-size: 0.78rem;
  }

  .score {
    font-size: clamp(2.6rem, 8vw, 4.6rem);
    line-height: 1;
    font-weight: 900;
  }

  .badge {
    display: inline-flex;
    width: fit-content;
    padding: 8px 12px;
    border-radius: 999px;
    background: rgba(255, 201, 71, 0.16);
    color: #ffd36a;
    font-weight: 700;
  }

  .form-section,
  .result-section,
  .summary-card {
    display: grid;
    gap: 12px;
  }

  .section-title,
  .summary-card p {
    margin: 0;
  }

  .account-box,
  .anonymous-fields,
  .anonymous-copy,
  .summary-card {
    display: grid;
    gap: 8px;
    padding: 14px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.04);
  }

  .anonymous-copy {
    background: linear-gradient(180deg, rgba(255, 154, 60, 0.16), rgba(255, 154, 60, 0.08));
    border: 1px solid rgba(255, 166, 77, 0.28);
  }

  .anonymous-copy p {
    color: #ffbf80;
  }

  .account-box p {
    margin: 0;
  }

  label {
    display: grid;
    gap: 6px;
  }

  input,
  select {
    min-height: 46px;
    border-radius: 12px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: rgba(255, 255, 255, 0.06);
    color: inherit;
    padding: 0 14px;
  }

  .error {
    margin: 0;
    color: #ff8f8f;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .rank {
    font-size: 2rem;
    font-weight: 900;
  }

  .restart-button {
    width: 100%;
    min-height: 58px;
    border: 1px solid rgba(168, 109, 255, 0.34);
    border-radius: 999px;
    background:
      linear-gradient(180deg, rgba(179, 126, 255, 0.96), rgba(124, 77, 255, 0.96));
    color: #150724;
    font-size: 1rem;
    font-weight: 900;
    letter-spacing: 0.01em;
    cursor: pointer;
    box-shadow:
      0 14px 28px rgba(124, 77, 255, 0.24),
      inset 0 1px 0 rgba(240, 229, 255, 0.35);
    transition:
      transform 120ms ease,
      box-shadow 120ms ease,
      filter 120ms ease;
  }

  .restart-button:hover {
    filter: brightness(1.03);
    transform: translateY(-1px);
    box-shadow:
      0 18px 34px rgba(124, 77, 255, 0.3),
      inset 0 1px 0 rgba(240, 229, 255, 0.4);
  }

  .restart-button:active {
    transform: translateY(0);
  }

  .autosave-status {
    text-align: center;
    font-weight: 700;
  }
</style>
