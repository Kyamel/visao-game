<script lang="ts">
  import type { Snippet } from 'svelte';
  import { GAME_HEIGHT, GAME_WIDTH } from '../../../game/config';

  let {
    id = undefined,
    hidden = false,
    pageOffset = undefined as string | undefined,
    overlay = undefined,
    children
  }: {
    id?: string;
    hidden?: boolean;
    pageOffset?: string;
    overlay?: Snippet;
    children: Snippet;
  } = $props();

  let viewportEl = $state<HTMLDivElement | null>(null);
  let fullscreenElement = $state<Element | null>(null);
  let isFullscreen = $derived(fullscreenElement === viewportEl);
  let resizeObserver: ResizeObserver | null = null;

  function bindViewport(node: HTMLDivElement) {
    viewportEl = node;
    if (typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined') {
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(() => {
        window.dispatchEvent(new Event('resize'));
      });
      resizeObserver.observe(node);
    }

    return () => {
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (viewportEl === node) viewportEl = null;
    };
  }

  async function toggleFullscreen() {
    if (!viewportEl) return;

    try {
      if (fullscreenElement === viewportEl) {
        await document.exitFullscreen();
      } else {
        await viewportEl.requestFullscreen();
      }
    } catch (error) {
      console.error('Nao foi possivel alternar o fullscreen do jogo.', error);
    }
  }
</script>

<svelte:document bind:fullscreenElement={fullscreenElement} />

<div
  class="viewport"
  {id}
  class:viewport--hidden={hidden}
  class:viewport--fullscreen={isFullscreen}
  style={`--game-width: ${GAME_WIDTH}; --game-height: ${GAME_HEIGHT};${pageOffset !== undefined ? ` --viewport-page-offset: ${pageOffset};` : ''}`}
  {@attach bindViewport}
>
  <div class="viewport-stage">
    {@render children()}
    {@render overlay?.()}
  </div>
  <button
    type="button"
    class="fullscreen-btn"
    onclick={toggleFullscreen}
    aria-label={isFullscreen ? 'Sair do modo tela cheia' : 'Tela cheia'}
    title={isFullscreen ? 'Sair do modo tela cheia' : 'Tela cheia'}
  >
    {#if isFullscreen}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/>
        <path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>
      </svg>
    {:else}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/>
        <path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>
      </svg>
    {/if}
  </button>
</div>

<style>
  .viewport {
    --viewport-side-gutter: clamp(20px, 6vw, 48px);
    --viewport-page-offset: calc(88px + (var(--space-md) * 2));
    position: relative;
    width: min(
      calc(var(--game-width) * 1px),
      calc((100dvh - var(--viewport-page-offset)) * var(--game-width) / var(--game-height)),
      calc(100vw - (var(--viewport-side-gutter) * 2))
    );
    max-width: calc(100vw - (var(--viewport-side-gutter) * 2));
    max-height: calc(100dvh - var(--viewport-page-offset));
    aspect-ratio: var(--game-width) / var(--game-height);
    display: grid;
    place-items: center;
    border-radius: var(--radius-lg);
    overflow: hidden;
    background: var(--color-game-bg);
    box-shadow: var(--shadow-game);
  }

  @media (max-width: 768px) {
    .viewport {
      --viewport-side-gutter: 0px;
      width: 100vw;
      max-width: 100vw;
      max-height: 100dvh;
      border-radius: 0;
    }
  }

  .viewport--hidden {
    display: none;
  }

  .viewport--fullscreen {
    width: 100dvw;
    height: 100dvh;
    max-width: 100dvw;
    max-height: 100dvh;
    border-radius: 0;
    aspect-ratio: unset;
    background: black;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  @media (max-width: 768px) {
    .viewport--fullscreen {
      width: 100vw;
      height: 100dvh;
      max-width: 100vw;
      max-height: 100dvh;
    }
  }

  .viewport-stage {
    width: 100%;
    height: 100%;
  }

  .viewport--fullscreen .viewport-stage {
    width: min(100dvw, calc(100dvh * var(--game-width) / var(--game-height)));
    height: min(100dvh, calc(100dvw * var(--game-height) / var(--game-width)));
    max-width: 100%;
    max-height: 100%;
  }

  .viewport :global([data-game-canvas]) {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .viewport :global([data-game-canvas] canvas) {
    display: block;
    max-width: 100%;
    max-height: 100%;
  }

  .viewport :global([data-game-canvas] > div) {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .fullscreen-btn {
    position: absolute;
    right: max(8px, env(safe-area-inset-right));
    bottom: max(8px, env(safe-area-inset-bottom));
    width: 40px;
    height: 40px;
    padding: 6px;
    border: none;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.45);
    color: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s;
    z-index: 10;
  }

  .fullscreen-btn:hover {
    background: rgba(0, 0, 0, 0.7);
  }

  .fullscreen-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    background: rgba(0, 0, 0, 0.7);
  }

  .fullscreen-btn svg {
    width: 100%;
    height: 100%;
  }
</style>
