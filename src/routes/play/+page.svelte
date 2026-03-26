<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { GameHandle } from '../../game/createSpaceRunner';

  let container: HTMLDivElement | null = null;
  let gameHandle: GameHandle | null = null;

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
  <div class="game-wrapper" id="game-wrapper">
    <div class="game-canvas" bind:this={container}></div>
  </div>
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

  :global(#game-wrapper:fullscreen),
  :global(#game-wrapper:-webkit-full-screen) {
    width: 100dvw;
    height: 100dvh;
    border-radius: 0;
    aspect-ratio: unset;
  }

  .game-canvas { width: 100%; height: 100%; }

  :global(.game-canvas canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
</style>