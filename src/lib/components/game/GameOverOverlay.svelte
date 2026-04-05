<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import { COURSE_LABELS } from '$lib/constants';
  import { fetchAuthSession } from '$lib/client/auth';
  import { savePendingAuthRun } from '$lib/client/pending-auth-run';
  import { submitRun } from '../../../game/api/runClient';
  import type { GameOverData, SubmitRunResponse } from '../../../game/types';
  import type { AuthPlayer } from '$lib/types';
  import { formatScore } from '$lib/client/format';

  let {
    data,
    isPersonalBest,
    onrestart
  }: {
    data: GameOverData;
    isPersonalBest: boolean;
    onrestart: () => void;
  } = $props();

  function loadStoredPlayer(): { name: string } {
    try {
      const stored = localStorage.getItem('vj_last_player');
      if (stored) {
        const parsed = JSON.parse(stored) as { name?: string };
        return {
          name: parsed.name ?? ''
        };
      }
    } catch (err) {
      console.warn('Não foi possível ler dados locais do jogador.', err);
    }

    return {
      name: ''
    };
  }

  const storedPlayer = loadStoredPlayer();

  let authPlayer = $state<AuthPlayer | null>(null);
  let authLoading = $state(true);
  let playerName = $state(storedPlayer.name);
  let formError = $state('');
  let saveError = $state('');
  let isSaving = $state(false);
  let submitResult = $state<SubmitRunResponse['result'] | null>(null);
  let showShareModal = $state(false);

  let isInvalidRun = $derived(data.invalidRun === true);

  function ghostBonusCount(): number {
    return data.ghostBonusCount ?? Math.floor((data.ghostBonus ?? 0) / 10000);
  }

  function ghostBonusScore(): number {
    return ghostBonusCount() * 10000;
  }

  function ghostBonusIcons(): number[] {
    return Array.from({ length: ghostBonusCount() }, (_, index) => index);
  }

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

      localStorage.setItem('vj_last_player', JSON.stringify({ name }));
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
              name: playerName.trim()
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

  async function goToAuth(path: '/login' | '/signup' = '/login') {
    saveError = '';
    formError = '';

    if (!playerName.trim()) {
      formError = 'Digite seu nome.';
      return;
    }

    localStorage.setItem('vj_last_player', JSON.stringify({ name: playerName.trim() }));
    savePendingAuthRun(data);
    location.assign(path);
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).catch(() => {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    });

    alert('Link copiado para a área de transferência!');
  }
</script>

<div class="overlay">
  <div class="card">
    <p class="eyebrow">Fim da run</p>
    <div class="score">{formatScore(data.score)}</div>
    <p class="meta">Pontos · {data.duration}s</p>

    {#if ghostBonusCount() > 0}
      <div class="ghost-bonus">
        <div class="ghost-bonus-label">Ghosts Capturados:</div>
        <div class="ghost-bonus-icons">
          {#each ghostBonusIcons() as index (index)}
            <img class="ghost-icon" src="/assets/sprites/animations/ghost/ghost_0.svg" alt="" aria-hidden="true" />
          {/each}
        </div>
        <div class="ghost-bonus-score">+{formatScore(ghostBonusScore())}</div>
      </div>
    {/if}

    {#if isPersonalBest}
      <div class="badge">🌟 Novo recorde local</div>
    {/if}

    <hr />

    {#if isInvalidRun}
      <div class="form-section">
        <p class="section-title">Run inválida</p>
        <p class="error">Debugger ativo, score não será enviado ao leaderboard.</p>
      </div>
    {:else if !submitResult}
      <div class="form-section">
      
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

            <div class="anonymous-copy">
              <p>Sem login, seu score entra apenas no leaderboard arcade como uma run anônima.</p>
              <div class="anonymous-actions">
                <Button variant="secondary" onclick={() => void goToAuth('/login')}>Entrar</Button>
                <Button variant="ghost" onclick={() => void goToAuth('/signup')}>Criar conta</Button>
              </div>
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
          <Button onclick={() => showShareModal = true} size="xl" disabled={!submitResult}>
            <span>📤 Compartilhar Replay</span>
          </Button>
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

<div class="share-modal-overlay" class:visible={showShareModal} onclick={() => showShareModal = false} onkeydown={(e) => { if (e.key === 'Escape') showShareModal = false; }} role="button" aria-label="Fechar modal de compartilhamento" tabindex="0">
  <div class="share-modal-content" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" aria-labelledby="share-title" tabindex="0">
    <h3 id="share-title">Compartilhar Replay</h3>
    <div class="share-options">
      <button class="share-option" onclick={() => { copyToClipboard(`${window.location.origin}/replay/${data.runId}`); showShareModal = false; }}>
        📋 Copiar Link
      </button>
      <button class="share-option" onclick={() => { window.open(`https://wa.me/?text=${encodeURIComponent(`Confira meu score de ${formatScore(data.score)} no Visão Game! ${window.location.origin}/replay/${data.runId}`)}`, '_blank'); showShareModal = false; }}>
        💬 WhatsApp
      </button>
      <button class="share-option" onclick={() => { window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Confira meu score de ${formatScore(data.score)} no Visão Game!`)}&url=${encodeURIComponent(`${window.location.origin}/replay/${data.runId}`)}`, '_blank'); showShareModal = false; }}>
        🐦 Twitter
      </button>
      <button class="share-option" onclick={() => { window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${window.location.origin}/replay/${data.runId}`)}`, '_blank'); showShareModal = false; }}>
        📘 Facebook
      </button>
      <button class="share-option" onclick={() => { window.open(`https://www.linkedin.com/sharing/share-offscreen/?url=${encodeURIComponent(`${window.location.origin}/replay/${data.runId}`)}`, '_blank'); showShareModal = false; }}>
        💼 LinkedIn
      </button>
    </div>
    <button class="close-modal" onclick={() => showShareModal = false}>Fechar</button>
  </div>
</div>

<style>
  .overlay {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, #040b14 78%, transparent);
    padding: 16px;
  }

  .card {
    width: min(100%, 430px);
    display: grid;
    gap: 12px;
    padding: 18px;
    border-radius: 20px;
    background: #0b1524;
    color: #f4efe5;
    border: 1px solid rgba(255, 255, 255, 0.08);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
    max-height: min(100%, 720px);
    overflow: auto;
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
    font-size: 0.72rem;
  }

  .score {
    font-size: clamp(2.2rem, 7vw, 3.8rem);
    line-height: 1;
    font-weight: 900;
  }

  .badge {
    display: inline-flex;
    width: fit-content;
    padding: 6px 10px;
    border-radius: 999px;
    background: rgba(255, 201, 71, 0.16);
    color: #ffd36a;
    font-weight: 700;
    font-size: 0.92rem;
  }

  .form-section,
  .result-section,
  .summary-card {
    display: grid;
    gap: 10px;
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
    gap: 6px;
    padding: 12px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.04);
  }

  .anonymous-copy {
    background: linear-gradient(180deg, rgba(255, 154, 60, 0.16), rgba(255, 154, 60, 0.08));
    border: 1px solid rgba(255, 166, 77, 0.28);
  }

  .anonymous-copy p {
    color: #ffbf80;
  }

  .anonymous-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .account-box p {
    margin: 0;
  }

  label {
    display: grid;
    gap: 4px;
  }

  input {
    min-height: 42px;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: rgba(255, 255, 255, 0.06);
    color: inherit;
    padding: 0 12px;
  }

  .error {
    margin: 0;
    color: #ff8f8f;
  }

  .ghost-bonus {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.08);
  }

  .ghost-bonus-label {
    font-size: 0.85rem;
    color: rgba(244, 239, 229, 0.72);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    white-space: nowrap;
  }

  .ghost-bonus-icons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .ghost-icon {
    display: inline-block;
    width: 24px;
    height: 24px;
  }

  .ghost-bonus-score {
    font-size: 1rem;
    font-weight: 700;
    color: #ffd36a;
    margin-left: auto;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .rank {
    font-size: 1.7rem;
    font-weight: 900;
  }

  .restart-button {
    width: 100%;
    min-height: 50px;
    border: 1px solid rgba(168, 109, 255, 0.34);
    border-radius: 999px;
    background:
      linear-gradient(180deg, rgba(179, 126, 255, 0.96), rgba(124, 77, 255, 0.96));
    color: #150724;
    font-size: 0.95rem;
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

  @media (max-width: 480px) {
    .overlay {
      padding: 10px;
    }

    .card {
      gap: 10px;
      padding: 14px;
      border-radius: 18px;
      max-height: min(100%, 640px);
    }

    .score {
      font-size: clamp(1.9rem, 10vw, 3rem);
    }

    .account-box,
    .anonymous-fields,
    .anonymous-copy,
    .summary-card {
      padding: 10px;
    }

    .rank {
      font-size: 1.45rem;
    }

    .restart-button {
      min-height: 46px;
      font-size: 0.9rem;
    }
  }

  .share-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
  }

  .share-modal-overlay.visible {
    opacity: 1;
    pointer-events: auto;
  }

  .share-modal-content {
    background: #0b1524;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 20px;
    max-width: 400px;
    width: 90%;
    color: #f4efe5;
  }

  .share-modal-content h3 {
    margin: 0 0 16px 0;
    font-size: 1.2rem;
  }

  .share-options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 12px;
    margin-bottom: 16px;
  }

  .share-option {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    color: inherit;
    font-size: 0.9rem;
    cursor: pointer;
    transition: background 0.2s;
  }

  .share-option:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  .close-modal {
    width: 100%;
    padding: 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    color: inherit;
    cursor: pointer;
  }
</style>
