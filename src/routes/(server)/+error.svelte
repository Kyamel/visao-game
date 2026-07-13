<script lang="ts">
	import { page } from '$app/state';
	import { Button, PageSection } from '$lib/components';
	import Home from '@lucide/svelte/icons/house';
	import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
	import Trophy from '@lucide/svelte/icons/trophy';

	const status = $derived(page.status);
	const isNotFound = $derived(status === 404);
	const title = $derived(isNotFound ? 'Página não encontrada' : 'Algo deu errado');
	const message = $derived(
		isNotFound
			? 'Essa página não existe ou foi movida. Continue a campanha por um destes caminhos:'
			: (page.error?.message ?? 'Tivemos um problema inesperado. Tente novamente em instantes.')
	);
</script>

<svelte:head>
	<title>{title} — Visão Júnior</title>
</svelte:head>

<PageSection>
	<div class="error">
		<p class="error__code" aria-hidden="true">{status}</p>
		<h1 class="error__title">{title}</h1>
		<p class="error__message">{message}</p>

		<div class="error__actions">
			<Button href="/">
				<Home size={18} aria-hidden="true" />
				Início
			</Button>
			<Button href="/play" variant="secondary">
				<Gamepad2 size={18} aria-hidden="true" />
				Jogar agora
			</Button>
			<Button href="/leaderboard" variant="secondary">
				<Trophy size={18} aria-hidden="true" />
				Leaderboards
			</Button>
		</div>
	</div>
</PageSection>

<style>
	.error {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--space-md);
		padding: var(--space-2xl) 0;
	}

	.error__code {
		margin: 0;
		font-size: clamp(4rem, 18vw, 9rem);
		font-weight: var(--fw-900);
		line-height: 1;
		color: var(--color-brand);
		opacity: 0.9;
	}

	.error__title {
		margin: 0;
		font-size: clamp(1.6rem, 5vw, 2.4rem);
	}

	.error__message {
		margin: 0;
		max-width: 46ch;
		color: var(--color-muted);
	}

	.error__actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-sm);
		margin-top: var(--space-sm);
	}
</style>
