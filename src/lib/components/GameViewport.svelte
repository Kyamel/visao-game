<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    id = undefined,
    hidden = false,
    children
  }: {
    id?: string;
    hidden?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class="viewport" {id} class:viewport--hidden={hidden}>
  {@render children()}
</div>

<style>
  .viewport {
    position: relative;
    width: min(420px, 100%);
    aspect-ratio: 420 / 860;
    border-radius: var(--radius-lg);
    overflow: hidden;
    background: var(--color-game-bg);
    box-shadow: var(--shadow-game);
  }

  .viewport--hidden {
    display: none;
  }

  .viewport:fullscreen,
  .viewport:-webkit-full-screen {
    width: 100dvw;
    height: 100dvh;
    border-radius: 0;
    aspect-ratio: unset;
  }

  .viewport :global([data-game-canvas]) {
    width: 100%;
    height: 100%;
  }

  .viewport :global([data-game-canvas] canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
</style>
