<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { page } from '$app/state';
  import type { ReplayHandle } from '../../../game/createReplayRunner';
  import type { ReplayData } from '../../../game/types';

  let container: HTMLDivElement | null = null;
  let handle: ReplayHandle | null = null;
  let loading = $state(true);
  let errorMsg = $state('');

  const runId = $derived(page.params.runId);

  onMount(async () => {
    try {
      const res = await fetch(`/api/run/${runId}/replay`);
      if (!res.ok) {
        const msg = res.status === 404 ? 'Replay não encontrado ou ainda não disponível.' : `Erro ${res.status}`;
        errorMsg = msg;
        return;
      }

      const data: ReplayData = await res.json();
      const { createReplayRunner } = await import('../../../game/createReplayRunner');
      handle = await createReplayRunner(container!, data);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Falha ao carregar replay.';
    } finally {
      loading = false;
    }
  });

  onDestroy(() => {
    handle?.destroy();
  });
</script>

<svelte:head>
  <title>Replay | Visão Júnior Challenge</title>
</svelte:head>

<div class="play-root">
  {#if loading}
    <div class="loading-state">
      <p>Carregando replay…</p>
    </div>
  {:else if errorMsg}
    <div class="error-state">
      <p>{errorMsg}</p>
      <a href="/leaderboard" class="btn btn--primary">Ver leaderboard</a>
    </div>
  {/if}

  <div class="game-wrapper" id="replay-wrapper" class:hidden={loading || !!errorMsg}>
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

  .loading-state,
  .error-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-md);
    color: var(--color-muted);
  }

  .game-wrapper.hidden { display: none; }
  .game-canvas { width: 100%; height: 100%; }

  :global(.game-canvas canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
</style>
