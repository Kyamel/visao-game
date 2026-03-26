<script lang="ts">
  let {
    id = undefined,
    hidden = false,
    element = $bindable<HTMLDivElement | null>(null)
  }: {
    id?: string;
    hidden?: boolean;
    element?: HTMLDivElement | null;
  } = $props();
</script>

<div class="viewport" {id} class:viewport--hidden={hidden}>
  <div class="viewport__canvas" bind:this={element}></div>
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

  .viewport__canvas {
    width: 100%;
    height: 100%;
  }

  .viewport__canvas :global(canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
</style>
