<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import type { GameHandle } from '$lib/game/createSpaceRunner';
  import { COURSES, COURSE_LABELS } from '$lib/constants';

  // ── Game state machine ───────────────────────────
  type PageState = 'loading' | 'start' | 'playing' | 'gameover';

  let pageState  = $state<PageState>('loading');
  let container  = $state<HTMLDivElement | null>(null);
  let gameHandle = $state<GameHandle | null>(null);
  let isFullscreen = $state(false);

  // ── Game-over data ───────────────────────────────
  let finalScore    = $state(0);
  let finalDuration = $state(0);
  let isPersonalBest = $state(false);

  // ── Save-score form state ────────────────────────
  type SaveState = 'form' | 'saving' | 'result';
  let saveState   = $state<SaveState>('form');
  let playerName  = $state('');
  let playerCourse= $state(COURSES[0]);
  let playerEmail = $state('');
  let saveError   = $state('');

  // After save result
  let rankGeral   = $state<number | null>(null);
  let savedNewBest= $state(false);
  let savedPlayerId = $state<string | null>(null);
  let canVerifyEmail = $state(false);

  // Email verify state
  let verifyEmail  = $state('');
  let verifyStatus = $state<'idle' | 'sending' | 'sent' | 'error'>('idle');
  let verifyError  = $state('');

  // ── Lifecycle ────────────────────────────────────
  onMount(async () => {
    const { createSpaceRunner } = await import('$lib/game/createSpaceRunner');
    gameHandle = await createSpaceRunner(container!, {
      onGameOver: (score: number, duration: number) => {
        finalScore = score;
        finalDuration = duration;

        // Check personal best from localStorage
        const prev = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
        isPersonalBest = score > prev;
        if (isPersonalBest) localStorage.setItem('vj_best_score', String(score));

        // Reset form
        saveState   = 'form';
        saveError   = '';
        rankGeral   = null;
        savedNewBest= false;
        savedPlayerId = null;
        canVerifyEmail = false;
        verifyEmail = '';
        verifyStatus = 'idle';
        verifyError = '';

        // Restore previous name if available
        const stored = localStorage.getItem('vj_last_player');
        if (stored) {
          try {
            const p = JSON.parse(stored);
            playerName   = p.name ?? '';
            playerCourse = p.course ?? COURSES[0];
            playerEmail  = p.email ?? '';
          } catch { /* ignore */ }
        }

        pageState = 'gameover';
      }
    });
    pageState = 'start';
  });

  onDestroy(() => {
    gameHandle?.destroy();
  });

  // ── Actions ───────────────────────────────────────
  function handleStart() {
    pageState = 'playing';
    gameHandle?.start();
  }

  function handleRestart() {
    pageState = 'playing';
    gameHandle?.restart();
  }

  // ── Save score ────────────────────────────────────
  async function handleSave() {
    if (!playerName.trim()) { saveError = 'Digite seu nome.'; return; }
    if (!playerCourse)      { saveError = 'Selecione seu curso.'; return; }
    saveError = '';
    saveState = 'saving';

    try {
      // 1. Create player + run
      const startRes = await fetch('/api/run/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name:   playerName.trim(),
          course: playerCourse,
          email:  playerEmail.trim() || null
        })
      });
      if (!startRes.ok) throw new Error(`Erro ao criar run: ${startRes.status}`);
      const { runId, playerId } = await startRes.json() as { runId: string; playerId: string };

      // 2. Submit score
      const submitRes = await fetch('/api/run/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ runId, score: finalScore, duration: finalDuration })
      });
      if (!submitRes.ok) throw new Error(`Erro ao salvar: ${submitRes.status}`);
      const result = await submitRes.json() as {
        accepted: boolean; newBest?: boolean; rankGeral?: number; verified?: boolean
      };

      if (!result.accepted) {
        saveError = 'Score não aceito pelo servidor.';
        saveState = 'form';
        return;
      }

      // Persist for /me page
      localStorage.setItem('vj_last_run', JSON.stringify({ runId, playerName: playerName.trim(), course: playerCourse }));
      localStorage.setItem('vj_last_player', JSON.stringify({ name: playerName.trim(), course: playerCourse, email: playerEmail.trim() }));

      savedPlayerId   = playerId;
      rankGeral       = result.rankGeral ?? null;
      savedNewBest    = result.newBest ?? false;
      canVerifyEmail  = !result.verified && !!playerEmail.trim();
      if (canVerifyEmail) verifyEmail = playerEmail.trim();

      saveState = 'result';
    } catch (err) {
      saveError = err instanceof Error ? err.message : 'Falha inesperada.';
      saveState = 'form';
    }
  }

  // ── Email verification ────────────────────────────
  async function handleVerifyEmail() {
    if (!savedPlayerId || !verifyEmail.trim()) return;
    verifyStatus = 'sending';
    verifyError  = '';

    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ playerId: savedPlayerId, email: verifyEmail.trim() })
      });
      if (res.ok) {
        verifyStatus = 'sent';
      } else {
        const err = await res.json().catch(() => ({})) as { message?: string };
        verifyError  = err.message ?? 'Erro ao enviar.';
        verifyStatus = 'error';
      }
    } catch {
      verifyError  = 'Falha de rede.';
      verifyStatus = 'error';
    }
  }

  // ── Fullscreen ────────────────────────────────────
  function toggleFullscreen() {
    const wrapper = container?.parentElement;
    if (!wrapper) return;
    if (!document.fullscreenElement) {
      wrapper.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }

  $effect(() => {
    const handler = () => { isFullscreen = !!document.fullscreenElement; };
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  });
</script>

<svelte:head>
  <title>Jogar | Visão Júnior Challenge</title>
</svelte:head>

<!-- Full-page dark background -->
<div class="play-root">
  <!-- Centered game wrapper -->
  <div class="game-wrapper" id="game-wrapper">

    <!-- Phaser canvas mounts here -->
    <div class="game-canvas" bind:this={container}></div>

    <!-- ── LOADING overlay ─────────────────────── -->
    {#if pageState === 'loading'}
      <div class="overlay overlay--center">
        <div class="spinner"></div>
        <p class="overlay-sub">Carregando…</p>
      </div>
    {/if}

    <!-- ── START overlay ──────────────────────── -->
    {#if pageState === 'start'}
      <div class="overlay overlay--center">
        <img src="/visao/logo.png" alt="Visão Júnior" class="overlay-logo" />
        <h1 class="overlay-title">Visão Challenge</h1>
        <p class="overlay-sub">Destrua inimigos, enfrente o boss, salve seu score.</p>

        <div class="instructions">
          <div class="instr-row"><kbd>←→↑↓</kbd><span>Mover nave</span></div>
          <div class="instr-row"><span class="badge-green">AUTO</span><span>Tiro automático</span></div>
          <div class="instr-row"><span class="badge-brand">1000 pts</span><span>Aparece um boss</span></div>
        </div>

        <button class="btn-primary btn-large" onclick={handleStart}>
          ▶ Iniciar
        </button>
      </div>
    {/if}

    <!-- ── GAME OVER overlay ───────────────────── -->
    {#if pageState === 'gameover'}
      <div class="overlay overlay--scroll">
        <div class="go-card">

          <!-- Score header -->
          <p class="go-label">FIM DA RUN</p>
          <div class="go-score-num">{finalScore.toLocaleString('pt-BR')}</div>
          <p class="go-score-sub">pontos</p>

          {#if isPersonalBest && saveState !== 'result'}
            <div class="go-best-badge">🏆 Novo recorde pessoal!</div>
          {/if}

          <hr class="go-divider" />

          <!-- ── FORM (before saving) ─────────── -->
          {#if saveState === 'form' || saveState === 'saving'}
            <div class="go-form">
              <label class="go-field">
                <span>Nome</span>
                <input
                  type="text"
                  bind:value={playerName}
                  maxlength="24"
                  placeholder="Seu nome"
                  disabled={saveState === 'saving'}
                />
              </label>

              <label class="go-field">
                <span>Curso</span>
                <select bind:value={playerCourse} disabled={saveState === 'saving'}>
                  {#each COURSES as c (c)}
                    <option value={c}>{COURSE_LABELS[c]}</option>
                  {/each}
                </select>
              </label>

              <label class="go-field">
                <span>E-mail <small>(opcional)</small></span>
                <input
                  type="email"
                  bind:value={playerEmail}
                  placeholder="voce@exemplo.com"
                  disabled={saveState === 'saving'}
                />
              </label>

              {#if saveError}
                <p class="go-error">{saveError}</p>
              {/if}

              <button
                class="btn-primary"
                onclick={handleSave}
                disabled={saveState === 'saving'}
              >
                {saveState === 'saving' ? 'Salvando…' : 'Salvar no ranking'}
              </button>
            </div>

          <!-- ── RESULT (after saving) ─────────── -->
          {:else if saveState === 'result'}
            <div class="go-result">
              {#if savedNewBest}
                <div class="go-best-badge">🏆 Novo recorde pessoal!</div>
              {/if}
              {#if rankGeral !== null}
                <div class="go-rank">#{rankGeral}</div>
                <p class="go-rank-label">posição no ranking geral</p>
              {/if}

              <!-- Email verification -->
              {#if canVerifyEmail && verifyStatus !== 'sent'}
                <div class="go-verify">
                  <p class="go-verify-title">Entrar no ranking UFOP</p>
                  <p class="go-verify-sub">
                    Verifique um e-mail <strong>@ufop.edu.br</strong> para o ranking institucional.
                  </p>
                  <input
                    type="email"
                    bind:value={verifyEmail}
                    placeholder="voce@ufop.edu.br"
                    class="go-verify-input"
                    disabled={verifyStatus === 'sending'}
                  />
                  {#if verifyError}
                    <p class="go-error">{verifyError}</p>
                  {/if}
                  <button
                    class="btn-secondary btn-sm"
                    onclick={handleVerifyEmail}
                    disabled={verifyStatus === 'sending'}
                  >
                    {verifyStatus === 'sending' ? 'Enviando…' : 'Enviar link de verificação'}
                  </button>
                </div>
              {:else if verifyStatus === 'sent'}
                <p class="go-verify-sent">✓ Link enviado! Verifique seu e-mail.</p>
              {/if}

              <a href="/leaderboard" class="btn-primary" style="text-align:center;display:block;text-decoration:none;margin-top:8px">
                Ver leaderboard
              </a>
            </div>
          {/if}

          <hr class="go-divider" />

          <button class="btn-secondary" onclick={handleRestart}>
            ↺ Jogar de novo
          </button>
        </div>
      </div>
    {/if}

    <!-- ── Fullscreen button ────────────────── -->
    {#if pageState !== 'loading'}
      <button class="fullscreen-btn" onclick={toggleFullscreen} title="Tela cheia">
        {#if isFullscreen}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
        {/if}
      </button>
    {/if}

  </div><!-- /game-wrapper -->
</div><!-- /play-root -->

<style>
  /* ── Page root ─────────────────────────── */
  .play-root {
    min-height: calc(100dvh - 88px); /* minus header */
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-bg);
    padding: 16px;
  }

  /* ── Game wrapper: the frame ────────────── */
  .game-wrapper {
    position: relative;
    width: min(420px, 100%);
    /* 420:860 ratio */
    aspect-ratio: 420 / 860;
    border-radius: 24px;
    overflow: hidden;
    background: #07111f;
    box-shadow: 0 28px 64px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(141, 179, 75, 0.12);
  }

  /* Fullscreen adjustments */
  :global(#game-wrapper:fullscreen),
  :global(#game-wrapper:-webkit-full-screen) {
    width: 100dvw;
    height: 100dvh;
    border-radius: 0;
    aspect-ratio: unset;
  }

  /* ── Canvas fills the wrapper ────────────── */
  .game-canvas {
    width: 100%;
    height: 100%;
  }

  :global(.game-canvas canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }

  /* ── Overlay base ────────────────────────── */
  .overlay {
    position: absolute;
    inset: 0;
    z-index: 20;
    background: rgba(4, 10, 20, 0.88);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .overlay--scroll {
    align-items: flex-start;
    overflow-y: auto;
    padding: 20px 16px;
  }

  .overlay--center {
    flex-direction: column;
    gap: 12px;
    padding: 24px 20px;
    text-align: center;
  }

  /* ── Start overlay ───────────────────────── */
  .overlay-logo {
    height: 44px;
    object-fit: contain;
    filter: brightness(1.1);
    margin-bottom: 4px;
  }

  .overlay-title {
    font-size: 26px;
    font-weight: 900;
    color: #ddecc8;
    margin: 0;
    line-height: 1.1;
  }

  .overlay-sub {
    font-size: 13px;
    color: rgba(221, 236, 200, 0.6);
    margin: 0;
    max-width: 28ch;
    line-height: 1.5;
  }

  .instructions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(141, 179, 75, 0.14);
    border-radius: 14px;
    padding: 12px 16px;
    width: 100%;
    max-width: 260px;
  }

  .instr-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
    color: rgba(221, 236, 200, 0.75);
  }

  kbd {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 6px;
    padding: 2px 7px;
    font-family: monospace;
    font-size: 11px;
    color: #ddecc8;
    white-space: nowrap;
  }

  .badge-green {
    background: rgba(141, 179, 75, 0.18);
    color: #b8de6b;
    border-radius: 6px;
    padding: 2px 7px;
    font-size: 11px;
    font-weight: 700;
  }

  .badge-brand {
    background: rgba(255, 130, 210, 0.14);
    color: #ff8ed8;
    border-radius: 6px;
    padding: 2px 7px;
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
  }

  /* ── Spinner ─────────────────────────────── */
  .spinner {
    width: 36px;
    height: 36px;
    border: 3px solid rgba(141, 179, 75, 0.2);
    border-top-color: #8db34b;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ── Game-over card ──────────────────────── */
  .go-card {
    width: 100%;
    max-width: 340px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: #ddecc8;
  }

  .go-label {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: rgba(141, 179, 75, 0.9);
    margin: 0;
  }

  .go-score-num {
    font-size: 52px;
    font-weight: 900;
    line-height: 1;
    background: linear-gradient(135deg, #b8de6b, #8db34b);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .go-score-sub {
    font-size: 13px;
    color: rgba(221, 236, 200, 0.45);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin: -4px 0 0;
  }

  .go-best-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 999px;
    background: rgba(141, 179, 75, 0.14);
    border: 1px solid rgba(141, 179, 75, 0.28);
    color: #b8de6b;
    font-size: 13px;
    font-weight: 700;
    align-self: flex-start;
  }

  .go-divider {
    border: none;
    border-top: 1px solid rgba(141, 179, 75, 0.1);
    margin: 2px 0;
  }

  /* Form */
  .go-form { display: flex; flex-direction: column; gap: 10px; }

  .go-field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: rgba(221, 236, 200, 0.55);
  }

  .go-field input,
  .go-field select {
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 12px;
    padding: 10px 13px;
    background: rgba(255, 255, 255, 0.04);
    color: #ddecc8;
    font-size: 14px;
    outline: none;
    transition: border-color 0.15s;
    -webkit-appearance: none;
    appearance: none;
  }

  .go-field select option { background: #0d1624; }

  .go-field input:focus,
  .go-field select:focus { border-color: rgba(141, 179, 75, 0.55); }

  .go-field input::placeholder { color: rgba(255, 255, 255, 0.2); }

  .go-error {
    font-size: 12px;
    color: #ff8a8a;
    margin: 0;
  }

  /* Result */
  .go-result { display: flex; flex-direction: column; gap: 10px; }

  .go-rank {
    font-size: 40px;
    font-weight: 900;
    color: #b8de6b;
    line-height: 1;
  }

  .go-rank-label {
    font-size: 12px;
    color: rgba(221, 236, 200, 0.45);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin: -4px 0 0;
  }

  /* Email verification in result */
  .go-verify {
    background: rgba(141, 179, 75, 0.06);
    border: 1px solid rgba(141, 179, 75, 0.14);
    border-radius: 14px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .go-verify-title { font-size: 13px; font-weight: 800; color: rgba(184, 222, 107, 0.9); margin: 0; }
  .go-verify-sub { font-size: 12px; color: rgba(221, 236, 200, 0.5); margin: 0; line-height: 1.5; }
  .go-verify-sub strong { color: #b8de6b; }
  .go-verify-input {
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 10px;
    padding: 9px 12px;
    background: rgba(255, 255, 255, 0.04);
    color: #ddecc8;
    font-size: 13px;
    outline: none;
  }
  .go-verify-sent { font-size: 13px; color: #8db34b; font-weight: 700; }

  /* ── Buttons ─────────────────────────────── */
  .btn-primary {
    padding: 13px 16px;
    background: linear-gradient(160deg, #9ec654, #7aa23c);
    color: #07110c;
    border: none;
    border-radius: 13px;
    font-weight: 800;
    font-size: 14px;
    cursor: pointer;
    transition: opacity 0.15s, transform 0.1s;
  }
  .btn-primary:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); }
  .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

  .btn-large { font-size: 16px; padding: 15px 32px; border-radius: 999px; }

  .btn-secondary {
    padding: 11px 16px;
    background: rgba(255, 255, 255, 0.06);
    color: #ddecc8;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 13px;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    transition: background 0.15s;
  }
  .btn-secondary:hover { background: rgba(255, 255, 255, 0.1); }
  .btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; }

  .btn-sm { padding: 9px 14px; font-size: 12px; }

  /* ── Fullscreen button ───────────────────── */
  .fullscreen-btn {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 30;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.45);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: rgba(255, 255, 255, 0.7);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px;
    transition: background 0.15s, color 0.15s;
    backdrop-filter: blur(4px);
  }
  .fullscreen-btn:hover { background: rgba(0, 0, 0, 0.65); color: #fff; }
  .fullscreen-btn svg { width: 100%; height: 100%; }

  /* ── Mobile tweaks ───────────────────────── */
  @media (max-width: 460px) {
    .play-root { padding: 0; align-items: flex-start; }
    .game-wrapper {
      width: 100%;
      border-radius: 0;
      aspect-ratio: unset;
      height: 100dvh;
    }
  }
</style>
