<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import Button from '$lib/components/ui/Button.svelte';
	import GameViewport from '$lib/components/game/GameViewport.svelte';
	import LoadingSpinner from '$lib/components/ui/LoadingSpinner.svelte';
	import ReplayTimeline from '$lib/components/game/ReplayTimeline.svelte';
	import type { PageData } from './$types';
	import type { ReplayHandle } from '../../../game/runtime/types';
	import type { ReplayData } from '../../../game/types';

	const PUBLIC_ORIGIN = 'https://visao-game.lucascamelo03.workers.dev';
	const SHARE_PREVIEW_PATH = '/assets/share-preview.png';
	const SHARE_PREVIEW_VERSION = '2026-04-13';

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
	const imageUrl = $derived(
		(() => {
			const url = new URL(SHARE_PREVIEW_PATH, PUBLIC_ORIGIN);
			url.searchParams.set('v', SHARE_PREVIEW_VERSION);
			return url.toString();
		})()
	);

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
				const msg =
					res.status === 404
						? 'Replay não encontrado ou ainda não disponível.'
						: `Erro ${res.status}`;
				errorMsg = msg;
				return;
			}

			const data: ReplayData = await res.json();
			replayData = data;
			const { createReplayRunner } = await import('../../../game/runtime/createReplayRunner');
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
