<script lang="ts">
  import { onMount, onDestroy, tick } from 'svelte';
  import GameViewport from '$lib/components/game/GameViewport.svelte';
  import ReplayTimeline from '$lib/components/game/ReplayTimeline.svelte';
  import StandaloneGameOver from '$lib/components/game/StandaloneGameOver.svelte';
  import type { GameHandle, ReplayHandle } from './runtime/types';
  import { updateLocalBestScore } from './stores/localBest';
  import {
    listOfflineReplays,
    getOfflineReplay,
    removeOfflineReplay,
    clearOfflineReplays,
    toReplayData,
    type OfflineReplayMeta
  } from './stores/offlineReplayStore';
  import type { GameOverData } from './types';
  import { EndReason } from '$lib/engine/types';
import { formatScore } from '$lib/client/format';

  let {
    assetBaseUrl = undefined,
    offline = true
  }: {
    assetBaseUrl?: string;
    offline?: boolean;
  } = $props();

  let container = $state<HTMLDivElement | null>(null);
  let gameHandle: GameHandle | null = null;
  let replayHandle = $state<ReplayHandle | null>(null);
  let gameOverData = $state<GameOverData | null>(null);
  let gameOverIsPersonalBest = $state(false);
  let replayPanelOpen = $state(false);
  let replays = $state<OfflineReplayMeta[]>([]);

  function bindContainer(node: HTMLDivElement) {
    container = node;
    return () => {
      if (container === node) container = null;
    };
  }

  function onGameOver(data: GameOverData) {
    if (data.invalidRun) {
      gameOverIsPersonalBest = false;
    } else {
      gameOverIsPersonalBest = updateLocalBestScore(data.score, { offline });
    }
    gameOverData = data;
  }

  async function mountGame() {
    if (!container) return;
    const { createGameRunner, createOfflineRunner } = await import('./runtime/createGameRunner');
    gameHandle = offline
      ? await createOfflineRunner(container, { assetBaseUrl, onGameOver })
      : await createGameRunner(container, { assetBaseUrl, onGameOver });
    await tick();
    gameHandle?.refresh?.();
    requestAnimationFrame(() => gameHandle?.refresh?.());
  }

  function handleRestart() {
    gameOverData = null;
    gameOverIsPersonalBest = false;
    gameHandle?.restart();
  }

  function openReplayPanel() {
    if (!gameOverData) {
      gameHandle?.pause();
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
    gameHandle?.destroy();
    gameHandle = null;
    replayHandle?.destroy();

    const { createReplayRunner } = await import('./runtime/createReplayRunner');
    replayHandle = await createReplayRunner(container, toReplayData(entry), {
      assetBaseUrl,
      onExit: () => {
        replayHandle?.destroy();
        replayHandle = null;
        void mountGame();
      }
    });
    await tick();
    replayHandle?.refresh?.();
    requestAnimationFrame(() => replayHandle?.refresh?.());
  }

  function deleteReplay(id: string) {
    removeOfflineReplay(id);
    replays = listOfflineReplays();
  }

  function handleClearReplays() {
    clearOfflineReplays();
    replays = listOfflineReplays();
  }

  function formatReason(reason: EndReason) {
    if (reason === EndReason.Death) return 'Derrota';
    if (reason === EndReason.Timeout) return 'Tempo esgotado';
    if (reason === EndReason.Finished) return 'Finalizado';
    return reason;
  }

  function formatDateTime(value: string) {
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
    <div data-game-canvas {@attach bindContainer}></div>
    {#snippet overlay()}
      <div class="toolbar">
        <button class="toolbar-btn" type="button" onclick={openReplayPanel} aria-label="Histórico de replays" title="Histórico">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
            <path d="M3 3v5h5"/>
            <path d="M12 7v5l4 2"/>
          </svg>
        </button>
      </div>

      {#if replayHandle}
        <ReplayTimeline handle={replayHandle} />
      {/if}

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
                      <div class="replay-score">Score {formatScore(entry.score)}</div>
                      <div class="replay-subtitle">
                        {entry.duration}s · {formatReason(entry.endReason)}{entry.playerName
                          ? ` · ${entry.playerName}`
                          : ''} · {formatDateTime(entry.createdAt)}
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

  @media (max-width: 768px) {
    .standalone-page {
      padding: 0;
    }
  }

  .toolbar {
    position: absolute;
    right: max(8px, env(safe-area-inset-right));
    bottom: calc(max(8px, env(safe-area-inset-bottom)) + 44px);
    z-index: 20;
  }

  .toolbar-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    padding: 8px;
    border: none;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.45);
    color: white;
    cursor: pointer;
    transition: background 0.15s;
  }

  .toolbar-btn:hover {
    background: rgba(0, 0, 0, 0.7);
  }

  .toolbar-btn svg {
    width: 100%;
    height: 100%;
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
