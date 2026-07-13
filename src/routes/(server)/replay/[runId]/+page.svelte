<script lang="ts">
	import { Button, LoadingSpinner } from '$lib/components';
	import { onDestroy, onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import GameViewport from '@visao/game/GameViewport.svelte';
	import ReplayTimeline from '@visao/game/ReplayTimeline.svelte';
	import type { PageData } from './$types';
	import type { ReplayHandle } from '@visao/game/runtime/types';
	import type { ReplayData } from '@visao/game/types';
	import { rpcRequest } from '$lib/client/rpc';

	const imageUrl =
		'https://visao-game.lucascamelo03.workers.dev/assets/share-preview.png?v=2026-04-13';

	let { data }: { data: PageData } = $props();
	let container = $state<HTMLDivElement | null>(null);
	let handle = $state<ReplayHandle | null>(null);
	let loading = $state(true);
	let errorMsg = $state('');
	let replayData = $state<ReplayData | null>(null);

	const runId = $derived(page.params.runId);
	const replayMeta = $derived(data.replayMeta ?? replayData);
	const replayScoreLabel = $derived(replayMeta?.score.toLocaleString('pt-BR'));
	const replayTitle = $derived(
		replayMeta
			? `Replay do Visão Game - Score: ${replayScoreLabel}`
			: 'Replay | Visão Júnior Challenge'
	);

	function bindGameCanvas(node: HTMLDivElement) {
		container = node;

		return () => {
			if (container === node) container = null;
		};
	}

	onMount(async () => {
		try {
			if (!runId) {
				errorMsg = 'Replay inválido.';
				return;
			}

			const response = await rpcRequest.getRunReplay({
				params: { runId }
			});
			if (!response.ok) {
				const msg =
					response.status === 404
						? 'Replay não encontrado ou ainda não disponível.'
						: response.message || `Erro ${response.status}`;
				errorMsg = msg;
				return;
			}

			const data: ReplayData = response.data;
			replayData = data;
			const { createReplayRunner } = await import('@visao/game/runtime');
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
	<title
		>{replayMeta ? `Replay - Score: ${replayScoreLabel}` : 'Replay | Visão Júnior Challenge'}</title
	>
	<meta property="og:title" content={replayTitle} />
	<meta property="og:description" content="Veja este replay incrível do Visão Game!" />
	<meta property="og:image" content={imageUrl} />
	<meta property="og:image:secure_url" content={imageUrl} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="733" />
	<meta property="og:image:alt" content="Visão Game Challenge" />
	<meta property="og:url" content={page.url.href} />
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={replayTitle} />
	<meta name="twitter:description" content="Veja este replay incrível do Visão Game!" />
	<meta name="twitter:image" content={imageUrl} />
	<meta name="twitter:image:alt" content="Visão Game Challenge" />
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
