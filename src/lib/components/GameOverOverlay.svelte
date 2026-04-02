<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import { COURSE_LABELS, COURSES, type Course } from '$lib/constants';
  import { submitRun } from '../../game/api/runClient';
  import type { GameOverData, SubmitRunResponse } from '../../game/types';

  let {
    data,
    isPersonalBest,
    onrestart
  }: {
    data: GameOverData;
    isPersonalBest: boolean;
    onrestart: () => void;
  } = $props();

  function loadStoredPlayer(): { name: string; course: Course; email: string } {
    try {
      const stored = localStorage.getItem('vj_last_player');
      if (stored) {
        const parsed = JSON.parse(stored) as { name?: string; course?: Course; email?: string };
        return {
          name: parsed.name ?? '',
          course: parsed.course && COURSES.includes(parsed.course) ? parsed.course : COURSES[0],
          email: parsed.email ?? ''
        };
      }
    } catch (err) {
      console.warn('Nao foi possivel ler dados locais do jogador.', err);
    }

    return {
      name: '',
      course: COURSES[0],
      email: ''
    };
  }

  const storedPlayer = loadStoredPlayer();

  let playerName = $state(storedPlayer.name);
  let playerCourse = $state<Course>(storedPlayer.course);
  let playerEmail = $state(storedPlayer.email);
  let formError = $state('');
  let saveError = $state('');
  let verifyError = $state('');
  let isSaving = $state(false);
  let isVerifying = $state(false);
  let verifySent = $state(false);
  let submitResult = $state<SubmitRunResponse['result'] | null>(null);
  let resolvedPlayerId = $state<string | null>(null);
  let verifyEmail = $state(storedPlayer.email);
  let isInvalidRun = $state(false);

  const verifyVisible = $derived(
    !!submitResult && !submitResult.verified && !!playerEmail.trim() && !verifySent
  );

  $effect(() => {
    isInvalidRun = data.invalidRun === true;
  });

  async function handleSubmit() {
    const name = playerName.trim();
    const email = playerEmail.trim();

    formError = '';
    saveError = '';

    if (!name) {
      formError = 'Digite seu nome.';
      return;
    }

    if (!playerCourse) {
      formError = 'Selecione seu curso.';
      return;
    }

    isSaving = true;

    try {
      localStorage.setItem(
        'vj_last_player',
        JSON.stringify({ name, course: playerCourse, email })
      );
      localStorage.setItem(
        'vj_last_run',
        JSON.stringify({ runId: data.runId, playerName: name, course: playerCourse })
      );

      const storedPlayerId = localStorage.getItem('vj_player_id') || null;
      const result = await submitRun({
        runId: data.runId,
        submitToken: data.submitToken,
        finalTick: data.finalTick,
        inputs: data.inputs,
        playerId: storedPlayerId,
        playerInfo: { name, course: playerCourse, email: email || null },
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
      resolvedPlayerId = result.result.playerId;
      verifyEmail = email;
      localStorage.setItem('vj_player_id', result.result.playerId);
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'Falha inesperada ao salvar.';
    } finally {
      isSaving = false;
    }
  }

  async function handleVerify() {
    if (!resolvedPlayerId) return;

    const email = verifyEmail.trim();
    verifyError = '';

    if (!email) {
      verifyError = 'Digite um e-mail para verificação.';
      return;
    }

    isVerifying = true;

    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ playerId: resolvedPlayerId, email })
      });

      if (!response.ok) {
        const errJson = (await response.json().catch((err) => {
          console.warn('Nao foi possivel ler a resposta de verificacao.', err);
          return {};
        })) as { message?: string };
        verifyError = errJson.message ?? 'Erro ao enviar.';
        return;
      }

      verifySent = true;
    } catch (err) {
      console.error('Falha ao solicitar verificacao de email.', err);
      verifyError = 'Falha de rede.';
    } finally {
      isVerifying = false;
    }
  }
</script>

<div class="overlay">
  <div class="card">
    <p class="eyebrow">Fim da run</p>
    <div class="score">{data.score.toLocaleString('pt-BR')}</div>
    <p class="meta">Pontos · {data.duration}s</p>

    {#if isPersonalBest}
      <div class="badge">Novo recorde pessoal</div>
    {/if}

    <hr />

    {#if isInvalidRun}
      <div class="form-section">
        <p class="section-title">Run invalida</p>
        <p class="error">
          Debugger ativo — score não será enviado ao leaderboard.
        </p>
      </div>
    {:else if !submitResult}
      <div class="form-section">
        <p class="section-title">Salvar score</p>

        <label>
          <span>Nome</span>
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

        <label>
          <span>E-mail</span>
          <small>(opcional — para ranking UFOP)</small>
          <input
            type="email"
            placeholder="voce@exemplo.com"
            bind:value={playerEmail}
            onkeydown={(event) => event.key === 'Enter' && void handleSubmit()}
          />
        </label>

        {#if formError}
          <p class="error">{formError}</p>
        {/if}

        {#if saveError}
          <p class="error">{saveError}</p>
        {/if}

        <Button size="xl" onclick={handleSubmit} disabled={isSaving}>
          {isSaving ? 'Salvando score...' : 'Salvar score'}
        </Button>
      </div>
    {:else}
      <div class="result-section">
        {#if submitResult.rank != null}
          <div class="rank">#{submitResult.rank}</div>
          <p class="rank-label">Posição no ranking geral</p>
        {/if}

        {#if verifyVisible}
          <div class="verify-card">
            <p class="verify-title">Entrar no ranking UFOP</p>
            <p class="verify-copy">
              Verifique um e-mail <strong>@ufop.edu.br</strong> para o ranking institucional.
            </p>
            <input
              type="email"
              placeholder="voce@ufop.edu.br"
              bind:value={verifyEmail}
              onkeydown={(event) => event.key === 'Enter' && void handleVerify()}
            />
            {#if verifyError}
              <p class="error">{verifyError}</p>
            {/if}
            <Button variant="secondary" onclick={handleVerify} disabled={isVerifying}>
              {isVerifying ? 'Enviando...' : 'Enviar link de verificação'}
            </Button>
          </div>
        {/if}

        {#if verifySent}
          <p class="success">Link enviado! Verifique seu e-mail.</p>
        {/if}

        <Button href="/leaderboard" size="xl">Ver leaderboard</Button>
      </div>
    {/if}

    <hr />

    <Button variant="secondary" size="xl" onclick={onrestart}>Jogar de novo</Button>
  </div>
</div>

<style>
  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: clamp(20px, 4vh, 40px) clamp(14px, 3vw, 24px);
    background: rgba(4, 10, 20, 0.58);
    backdrop-filter: blur(3px);
    z-index: 15;
  }

  .card {
    width: min(100%, 460px);
    max-height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 22px 18px;
    border-radius: 24px;
    border: 1px solid var(--color-border);
    background:
      linear-gradient(180deg, rgba(8, 15, 26, 0.98), rgba(6, 12, 22, 0.98));
    box-shadow:
      0 24px 48px rgba(0, 0, 0, 0.45),
      inset 0 1px 0 rgba(255, 255, 255, 0.04);
  }

  .eyebrow,
  .section-title,
  label span {
    margin: 0;
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--color-brand);
  }

  .score {
    font-size: clamp(2.75rem, 7vw, 4rem);
    line-height: 0.95;
    font-weight: 900;
    color: #b8de6b;
  }

  .meta,
  .rank-label,
  .verify-copy,
  label small {
    margin: 0;
    color: var(--color-on-dark-muted);
  }

  .meta {
    margin-top: -4px;
    font-size: 0.95rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .badge {
    align-self: flex-start;
    padding: 7px 14px;
    border-radius: 999px;
    border: 1px solid var(--color-brand-alpha-30);
    background: var(--color-brand-alpha-12);
    color: #b8de6b;
    font-size: 0.85rem;
    font-weight: 700;
  }

  hr {
    width: 100%;
    margin: 2px 0;
    border: none;
    border-top: 1px solid var(--color-border);
  }

  .form-section,
  .result-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  label small {
    font-size: 0.8rem;
  }

  input,
  select {
    width: 100%;
    min-height: 52px;
    padding: 0 16px;
    border-radius: 16px;
    border: 1px solid var(--color-white-alpha-8);
    background: rgba(255, 255, 255, 0.04);
    color: var(--color-text);
    font-size: 1.05rem;
    box-sizing: border-box;
    outline: none;
  }

  select {
    appearance: none;
    background: #0d1624;
  }

  input::placeholder {
    color: rgba(255, 255, 255, 0.32);
  }

  input:focus,
  select:focus {
    border-color: var(--color-brand-alpha-35);
    box-shadow: 0 0 0 3px var(--color-brand-alpha-12);
  }

  .error {
    margin: 0;
    color: #ff8a8a;
    font-size: 0.92rem;
  }

  .success {
    margin: 0;
    color: #b8de6b;
    font-size: 0.95rem;
    font-weight: 700;
  }

  .rank {
    font-size: clamp(2rem, 6vw, 3rem);
    line-height: 1;
    font-weight: 900;
    color: #b8de6b;
  }

  .rank-label {
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-size: 0.82rem;
  }

  .verify-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px;
    border-radius: 18px;
    background: var(--color-brand-alpha-5);
    border: 1px solid var(--color-border);
  }

  .verify-title {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 800;
    color: #b8de6b;
  }

  .verify-copy {
    font-size: 0.9rem;
    line-height: 1.45;
  }

  .verify-copy strong {
    color: #b8de6b;
  }
</style>
