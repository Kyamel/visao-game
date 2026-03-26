<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import GameViewport from '$lib/components/GameViewport.svelte';
  import StandaloneGameOver from '$lib/components/StandaloneGameOver.svelte';
  import type { GameHandle } from './createSpaceRunner';
  import type { ReplayHandle } from './createReplayRunner';
  import {
    listOfflineReplays,
    getOfflineReplay,
    removeOfflineReplay,
    clearOfflineReplays,
    toReplayData,
    type OfflineReplayMeta
  } from './offlineReplayStore';
  import type { GameOverData } from './types';

  let {
    assetBaseUrl = undefined,
    offline = true
  }: {
    assetBaseUrl?: string;
    offline?: boolean;
  } = $props();

  let container = $state<HTMLDivElement | null>(null);
  let gameHandle: GameHandle | null = null;
  let replayHandle: ReplayHandle | null = null;
  let gameOverData = $state<GameOverData | null>(null);
  let gameOverIsPersonalBest = $state(false);
  let replayPanelOpen = $state(false);
  let isPaused = $state(false);
  let replays = $state<OfflineReplayMeta[]>([]);

  function bindContainer(node: HTMLDivElement) {
    container = node;
    return () => {
      if (container === node) container = null;
    };
  }

  function onGameOver(data: GameOverData) {
    isPaused = false;
    const previousBest = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
    gameOverIsPersonalBest = data.score > previousBest;
    if (gameOverIsPersonalBest) {
      localStorage.setItem('vj_best_score', String(data.score));
    }
    gameOverData = data;
  }

  async function mountGame() {
    if (!container) return;
    const { createSpaceRunner } = await import('./createSpaceRunner');
    gameHandle = await createSpaceRunner(container, { assetBaseUrl, offline, onGameOver });
  }

  function handleRestart() {
    gameOverData = null;
    gameOverIsPersonalBest = false;
    isPaused = false;
    gameHandle?.restart();
  }

  function handleResume() {
    isPaused = false;
    gameHandle?.resume();
  }

  function openReplayPanel() {
    // Only pause if the game is actively running (not already in game over)
    if (!gameOverData) {
      gameHandle?.pause();
      isPaused = true;
    }
    replays = listOfflineReplays();
    replayPanelOpen = true;
  }

  function closeReplayPanel() {
    replayPanelOpen = false;
    // Game stays paused — user clicks the triangle to resume
  }

  async function startReplay(id: string) {
    const entry = getOfflineReplay(id);
    if (!entry || !container) return;

    closeReplayPanel();
    gameOverData = null;
    gameOverIsPersonalBest = false;
    isPaused = false;
    gameHandle?.destroy();
    gameHandle = null;
    replayHandle?.destroy();

    const { createReplayRunner } = await import('./createReplayRunner');
    replayHandle = await createReplayRunner(container, toReplayData(entry), {
      assetBaseUrl,
      onExit: () => {
        replayHandle?.destroy();
        replayHandle = null;
        void mountGame();
      }
    });
  }

  function deleteReplay(id: string) {
    removeOfflineReplay(id);
    replays = listOfflineReplays();
  }

  function handleClearReplays() {
    clearOfflineReplays();
    replays = listOfflineReplays();
  }

  function formatReason(reason: string) {
    if (reason === 'death') return 'Derrota';
    if (reason === 'timeout') return 'Tempo esgotado';
    if (reason === 'finished') return 'Finalizado';
    return reason;
  }

  function formatDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  onMount(() => {
    void mountGame();
  });

  onDestroy(() => {
    gameHandle?.destroy();
    replayHandle?.destroy();
  });
</script>

<div class="standalone-page">
  <GameViewport pageOffset="0px">
    {#snippet children()}
      <div data-game-canvas {@attach bindContainer}></div>
    {/snippet}
    {#snippet overlay()}
      <div class="toolbar">
        <button class="toolbar-btn" type="button" onclick={openReplayPanel}>Histórico</button>
      </div>

      {#if replayPanelOpen}
        <div
          class="replay-panel"
          role="dialog"
          aria-label="Histórico de replays"
          tabindex="-1"
          onclick={(e) => e.target === e.currentTarget && closeReplayPanel()}
          onkeydown={(e) => e.key === 'Escape' && closeReplayPanel()}
        >
          <div class="replay-card">
            <div class="replay-header">
              <p class="replay-title">Replays offline</p>
              <button
                class="replay-close"
                type="button"
                onclick={closeReplayPanel}
                aria-label="Fechar"
              >✕</button>
            </div>

            {#if replays.length === 0}
              <p class="replay-empty">Nenhuma partida salva ainda.</p>
            {:else}
              <div class="replay-list">
                {#each replays as entry (entry.id)}
                  <div class="replay-item">
                    <div class="replay-meta">
                      <div class="replay-score">Score {entry.score.toLocaleString('pt-BR')}</div>
                      <div class="replay-subtitle">
                        {entry.duration}s · {formatReason(entry.endReason)}{entry.playerName
                          ? ` · ${entry.playerName}`
                          : ''} · {formatDate(entry.createdAt)}
                      </div>
                    </div>
                    <div class="replay-actions">
                      <button
                        class="replay-action replay-action--primary"
                        type="button"
                        onclick={() => void startReplay(entry.id)}
                      >Reproduzir</button>
                      <button
                        class="replay-action"
                        type="button"
                        onclick={() => deleteReplay(entry.id)}
                      >Excluir</button>
                    </div>
                  </div>
                {/each}
              </div>
            {/if}

            <div class="replay-footer">
              <button class="replay-clear" type="button" onclick={handleClearReplays}>
                Limpar histórico
              </button>
            </div>
          </div>
        </div>
      {:else if isPaused && !gameOverData}
        <div class="paused-overlay">
          <button
            class="resume-btn"
            type="button"
            onclick={handleResume}
            aria-label="Continuar"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
          </button>
        </div>
      {:else if gameOverData}
        <StandaloneGameOver
          data={gameOverData}
          isPersonalBest={gameOverIsPersonalBest}
          onrestart={handleRestart}
        />
      {/if}
    {/snippet}
  </GameViewport>
</div>

<style>
  .standalone-page {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: 20px;
    background:
      radial-gradient(circle at top, rgba(141, 179, 75, 0.1), transparent 28%),
      #02060d;
    box-sizing: border-box;
  }

  .toolbar {
    position: absolute;
    bottom: 12px;
    left: 12px;
    z-index: 20;
  }

  .toolbar-btn {
    border: none;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 8px 12px;
  }

  .toolbar-btn:hover {
    background: rgba(0, 0, 0, 0.72);
  }

  /* Paused overlay */
  .paused-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(4, 10, 20, 0.45);
    backdrop-filter: blur(2px);
    z-index: 25;
  }

  .resume-btn {
    width: 80px;
    height: 80px;
    border: 2px solid rgba(141, 179, 75, 0.4);
    border-radius: 50%;
    background: rgba(141, 179, 75, 0.18);
    color: #b8de6b;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s, transform 0.1s;
  }

  .resume-btn:hover {
    background: rgba(141, 179, 75, 0.30);
    transform: scale(1.08);
  }

  .resume-btn:active {
    transform: scale(0.96);
  }

  .resume-btn svg {
    width: 36px;
    height: 36px;
    margin-left: 4px; /* optical centering for play triangle */
  }

  /* Replay panel */
  .replay-panel {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 20px 16px;
    background: rgba(4, 10, 20, 0.7);
    backdrop-filter: blur(3px);
    z-index: 30;
    overflow-y: auto;
  }

  .replay-card {
    width: min(100%, 520px);
    max-height: 100%;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 18px 16px;
    border-radius: 18px;
    border: 1px solid rgba(141, 179, 75, 0.2);
    background: rgba(7, 17, 31, 0.95);
    color: #ddecc8;
  }

  .replay-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .replay-title {
    margin: 0;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #8db34b;
  }

  .replay-close {
    border: none;
    background: transparent;
    color: #ddecc8;
    font-size: 18px;
    cursor: pointer;
    line-height: 1;
  }

  .replay-empty {
    margin: 0;
    color: rgba(221, 236, 200, 0.7);
    font-size: 14px;
  }

  .replay-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .replay-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 14px;
    border: 1px solid rgba(141, 179, 75, 0.18);
    background: rgba(4, 10, 20, 0.75);
  }

  .replay-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1;
  }

  .replay-score {
    font-size: 16px;
    font-weight: 800;
    color: #b8de6b;
  }

  .replay-subtitle {
    font-size: 12px;
    color: rgba(221, 236, 200, 0.7);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .replay-actions {
    display: flex;
    gap: 8px;
    flex-shrink: 0;
  }

  .replay-action {
    border: none;
    border-radius: 10px;
    padding: 8px 10px;
    background: rgba(255, 255, 255, 0.08);
    color: #ddecc8;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .replay-action--primary {
    background: linear-gradient(160deg, #9ec654, #7aa23c);
    color: #07110c;
  }

  .replay-footer {
    display: flex;
    justify-content: flex-end;
  }

  .replay-clear {
    border: none;
    border-radius: 10px;
    padding: 8px 12px;
    background: rgba(255, 255, 255, 0.08);
    color: #ddecc8;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }
</style>
