<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { GameHandle } from '$lib/game/createSpaceRunner';

  let container: HTMLDivElement | null = null;
  let gameHandle: GameHandle | null = null;

  onMount(async () => {
    const { createSpaceRunner } = await import('$lib/game/createSpaceRunner');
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
    padding: 16px;
  }

  .game-wrapper {
    position: relative;
    width: min(420px, 100%);
    aspect-ratio: 420 / 860;
    border-radius: 24px;
    overflow: hidden;
    background: #07111f;
    box-shadow:
      0 28px 64px rgba(0, 0, 0, 0.65),
      0 0 0 1px rgba(141, 179, 75, 0.12);
  }

  :global(#game-wrapper:fullscreen),
  :global(#game-wrapper:-webkit-full-screen) {
    width: 100dvw;
    height: 100dvh;
    border-radius: 0;
    aspect-ratio: unset;
  }

  .game-canvas {
    width: 100%;
    height: 100%;
  }

  :global(.game-canvas canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
</style>