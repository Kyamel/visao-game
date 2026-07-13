<script lang="ts">
	import { Button, Field, Notice, PageSection, Panel, SectionHeading, Stack, StatusMessage } from '$lib/components';
	import LogIn from '@lucide/svelte/icons/log-in';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import AuthAccountPanel from '$lib/views/auth/AuthAccountPanel.svelte';
	import AuthHowItWorksPanel from '$lib/views/auth/AuthHowItWorksPanel.svelte';
	import { logout } from '$lib/client/auth';
	import { loadAuthPlayer, persistPlayer, readErrorMessage } from '$lib/client/auth-page';
	import { readPendingAuthRun, submitPendingAuthRun } from '$lib/client/pending-auth-run';
	import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

	let authPlayer = $state<AuthPlayer | null>(null);
	let loading = $state(true);
	let message = $state('');
	let errorMsg = $state('');
	let rateLimited = $state(false);
	let loginValue = $state('');
	let loginPassword = $state('');
	let pendingRunNotice = $derived(readPendingAuthRun() !== null);

	async function finalizePendingRun() {
		if (!readPendingAuthRun()) return;

		try {
			const result = await submitPendingAuthRun();
			if (result) {
				message = 'Sessão iniciada e sua última run foi vinculada à conta com sucesso.';
			}
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao salvar a run pendente.';
		}
	}

	async function loadSession() {
		loading = true;
		try {
			authPlayer = await loadAuthPlayer();
			if (authPlayer) {
				await finalizePendingRun();
			}
		} catch (err) {
			console.warn('Falha ao carregar a sessão.', err);
		} finally {
			loading = false;
		}
	}

	async function submitLogin() {
		errorMsg = '';
		message = '';

		try {
			const response = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					login: loginValue,
					password: loginPassword
				})
			});

			if (response.status === 429) {
				rateLimited = true;
				errorMsg = await readErrorMessage(
					response,
					'Muitas tentativas. Tente novamente em 1 minuto.'
				);
				return;
			}
			rateLimited = false;

			if (!response.ok) {
				throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
			}

			const session = (await response.json()) as AuthSessionResponse;
			authPlayer = session.player;
			persistPlayer(session.player);
			message = 'Sessão iniciada com sucesso.';
			await finalizePendingRun();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao entrar.';
		}
	}

	async function handleLogout() {
		errorMsg = '';
		message = '';

		try {
			await logout();
			persistPlayer(null);
			authPlayer = null;
			message = 'Sessão encerrada.';
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao sair.';
		}
	}

	onMount(() => {
		void loadSession();
	});
</script>

<svelte:head>
	<title>Entrar — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Entrar"
		title="Acesse sua conta"
		description="Entre com seu nome único ou email para salvar runs rankeadas e gerenciar seu perfil."
	/>

	{#if loading}
		<Panel><StatusMessage>Carregando conta…</StatusMessage></Panel>
	{:else if authPlayer}
		<Panel>
			<AuthAccountPanel {authPlayer} onLogout={handleLogout} />

			{#if message}
				<StatusMessage variant="success">{message}</StatusMessage>
			{/if}
			{#if errorMsg}
				<StatusMessage variant="danger">{errorMsg}</StatusMessage>
			{/if}
		</Panel>
	{:else}
		<Stack gap="md">
			<Panel>
				<Stack gap="md">
					{#if pendingRunNotice}
						<Notice>
							Ao entrar, sua última run pendente será vinculada automaticamente à conta.
						</Notice>
					{/if}

					<Field
						label="Email ou nome de jogador"
						bind:value={loginValue}
						type="text"
						autocomplete="username"
						placeholder="voce@exemplo.com ou seu_nome"
					/>

					<Field
						label="Senha"
						bind:value={loginPassword}
						type="password"
						autocomplete="current-password"
						placeholder="Sua senha"
					/>

					<Button onclick={submitLogin}>
						<LogIn size={18} aria-hidden="true" />
						Entrar
					</Button>

					<Stack direction="row" gap="md">
						<a
							class="link"
							href={resolve('/recover')}
							class:link--highlight={rateLimited}
						>
							Esqueci minha senha
						</a>
						<a class="link" href={resolve('/signup')}>Criar conta</a>
					</Stack>

					{#if message}
						<StatusMessage variant="success">{message}</StatusMessage>
					{/if}
					{#if errorMsg}
						<StatusMessage variant="danger">{errorMsg}</StatusMessage>
					{/if}
				</Stack>
			</Panel>

			<AuthHowItWorksPanel />
		</Stack>
	{/if}
</PageSection>

<style>
	.link {
		color: var(--color-brand);
		font-size: var(--text-sm);
		text-decoration: none;
	}

	.link:hover {
		text-decoration: underline;
	}

	.link--highlight {
		font-weight: var(--fw-black);
		text-decoration: underline;
	}
</style>
