<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import GameViewport from '$lib/components/GameViewport.svelte';
  import type { GameHandle } from '../../game/createSpaceRunner';

  let container = $state<HTMLDivElement | null>(null);
  let gameHandle: GameHandle | null = null;

  function bindGameCanvas(node: HTMLDivElement) {
    container = node;

    return () => {
      if (container === node) container = null;
    };
  }

  onMount(async () => {
    const { createSpaceRunner } = await import('../../game/createSpaceRunner');
    gameHandle = await createSpaceRunner(container!);
  });

  onDestroy(() => {
    gameHandle?.destroy();
  });
</script>

<svelte:head>
  <title>Jogar | Visão Júnior Challenge</title>
</svelte:head>

<div class="play-root">
  <GameViewport id="game-wrapper">
    <div data-game-canvas {@attach bindGameCanvas}></div>
  </GameViewport>
</div>

<style>
  .play-root {
    min-height: calc(100dvh - 88px);
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-bg);
    padding: var(--space-md);
  }
</style>
