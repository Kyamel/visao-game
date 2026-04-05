<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { page } from '$app/state';
  import Button from '$lib/components/ui/Button.svelte';
  import GameViewport from '$lib/components/game/GameViewport.svelte';
  import LoadingSpinner from '$lib/components/ui/LoadingSpinner.svelte';
  import ReplayTimeline from '$lib/components/game/ReplayTimeline.svelte';
  import type { ReplayHandle } from '../../../../game/runtime/types';
  import type { ReplayData } from '../../../../game/types';

  let container = $state<HTMLDivElement | null>(null);
  let handle = $state<ReplayHandle | null>(null);
  let loading = $state(true);
  let errorMsg = $state('');
  let replayData = $state<ReplayData | null>(null);

  const runId = $derived(page.params.runId);
  const imageUrl = $derived(`https://visao-game.lucascamelo03.workers.dev/assets/visao/share-preview.png`);
  //${page.url.origin}

  function bindGameCanvas(node: HTMLDivElement) {
    container = node;

    return () => {
      if (container === node) container = null;
    };
  }

  onMount(async () => {
    try {
      const res = await fetch(`/api/run/${runId}/replay`);
      if (!res.ok) {
        const msg = res.status === 404 ? 'Replay não encontrado ou ainda não disponível.' : `Erro ${res.status}`;
        errorMsg = msg;
        return;
      }

      const data: ReplayData = await res.json();
      replayData = data;
      const { createReplayRunner } = await import('../../../../game/runtime/createReplayRunner');
      handle = await createReplayRunner(container!, data);
      await tick();
      handle.refresh?.();
      requestAnimationFrame(() => handle?.refresh?.());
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
  <title>{replayData ? `Replay - Score: ${replayData.score.toLocaleString('pt-BR')}` : 'Replay | Visão Júnior Challenge'}</title>
  <meta property="og:title" content={replayData ? `Replay do Visão Game - Score: ${replayData.score.toLocaleString('pt-BR')}` : 'Replay | Visão Júnior Challenge'} />
  <meta property="og:description" content="Veja este replay incrível do Visão Game!" />
  <meta property="og:image" content={imageUrl} />
  <meta property="og:url" content={page.url.href} />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={replayData ? `Replay do Visão Game - Score: ${replayData.score.toLocaleString('pt-BR')}` : 'Replay | Visão Júnior Challenge'} />
  <meta name="twitter:description" content="Veja este replay incrível do Visão Game!" />
  <meta name="twitter:image" content={imageUrl} />
</svelte:head>

<div class="play-root">
  {#if loading}
    <LoadingSpinner label="Carregando replay..." size="lg" />
  {:else if errorMsg}
    <div class="error-state">
      <p>{errorMsg}</p>
      <Button href="/leaderboard">Ver leaderboard</Button>
    </div>
  {/if}

  {#if replayData && !loading && !errorMsg}
    <div class="replay-meta">
      <span>Run {replayData.runId}</span>
      <span>Engine {replayData.engineVersion}</span>
    </div>
  {/if}

  <GameViewport id="replay-wrapper" hidden={loading || !!errorMsg}>
    <div data-game-canvas {@attach bindGameCanvas}></div>
    {#snippet overlay()}
      {#if handle}
        <ReplayTimeline {handle} />
      {/if}
    {/snippet}
  </GameViewport>
</div>

<style>
  .play-root {
    min-height: calc(100dvh - 88px);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-md);
    background: var(--color-bg);
    padding-block: var(--space-md);
    padding-inline: clamp(20px, 6vw, 48px);
  }

  .replay-meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    color: var(--color-muted);
    font-size: var(--text-sm);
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
