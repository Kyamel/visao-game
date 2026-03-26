<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import GameViewport from '$lib/components/GameViewport.svelte';
  import GameOverOverlay from '$lib/components/GameOverOverlay.svelte';
  import LoadingSpinner from '$lib/components/LoadingSpinner.svelte';
  import Button from '$lib/components/Button.svelte';
  import type { GameHandle } from '../../../game/createSpaceRunner';
  import type { GameOverData } from '../../../game/types';

  let container = $state<HTMLDivElement | null>(null);
  let gameHandle: GameHandle | null = null;
  let loading = $state(true);
  let errorMsg = $state('');
  let gameOverData = $state<GameOverData | null>(null);
  let gameOverIsPersonalBest = $state(false);

  function bindGameCanvas(node: HTMLDivElement) {
    container = node;

    return () => {
      if (container === node) container = null;
    };
  }

  function handleRestart() {
    gameOverData = null;
    gameOverIsPersonalBest = false;
    gameHandle?.restart();
  }

  onMount(async () => {
    try {
      const { createSpaceRunner } = await import('../../../game/createSpaceRunner');
      gameHandle = await createSpaceRunner(container!, {
        onGameOver: (data) => {
          const previousBest = parseInt(localStorage.getItem('vj_best_score') ?? '0', 10);
          gameOverIsPersonalBest = data.score > previousBest;
          if (gameOverIsPersonalBest) {
            localStorage.setItem('vj_best_score', String(data.score));
          }
          gameOverData = data;
        }
      });
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao carregar o jogo.';
    } finally {
      loading = false;
    }
  });

  onDestroy(() => {
    gameHandle?.destroy();
  });
</script>

<svelte:head>
  <title>Jogar | Visão Júnior Challenge</title>
</svelte:head>

<div class="play-root">
  {#if loading}
    <LoadingSpinner label="Carregando jogo..." size="lg" />
  {:else if errorMsg}
    <div class="error-state">
      <p>{errorMsg}</p>
      <Button href="/">Voltar para a campanha</Button>
    </div>
  {/if}

  <GameViewport id="game-wrapper" hidden={loading || !!errorMsg}>
    <div data-game-canvas {@attach bindGameCanvas}></div>
    {#snippet overlay()}
      {#if gameOverData}
        <GameOverOverlay
          data={gameOverData}
          isPersonalBest={gameOverIsPersonalBest}
          onrestart={handleRestart}
        />
      {/if}
    {/snippet}
  </GameViewport>
</div>

<style>
  .play-root {
    position: relative;
    min-height: calc(100dvh - 88px);
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-bg);
    padding-block: var(--space-md);
    padding-inline: clamp(20px, 6vw, 48px);
  }

  .error-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-md);
    color: var(--color-muted);
  }

  .error-state p {
    margin: 0;
    text-align: center;
  }
</style>
