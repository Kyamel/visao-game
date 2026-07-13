<script lang="ts">
	import { Button, Notice, PageSection, Panel, SectionHeading } from '$lib/components';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import AuthAccountPanel from '$lib/views/auth/AuthAccountPanel.svelte';
	import InstitutionalRulesPanel from '$lib/views/auth/InstitutionalRulesPanel.svelte';
	import { logout } from '$lib/client/auth';
	import { loadAuthPlayer, persistPlayer } from '$lib/client/auth-page';
	import type { AuthPlayer } from '$lib/types';
	import { clientResponse } from '$lib/client/client';

	const verifiedStatus = page.url.searchParams.get('verified');

	let authPlayer = $state<AuthPlayer | null>(null);
	let loading = $state(true);
	let message = $state(
		verifiedStatus === 'true'
			? 'Email verificado com sucesso.'
			: verifiedStatus === 'false'
				? 'O link de verificação é inválido ou expirou.'
				: ''
	);
	let errorMsg = $state('');
	let cooldownSeconds = $state(0);
	let cooldownInterval: ReturnType<typeof setInterval> | null = null;

	function startCooldown(seconds: number) {
		cooldownSeconds = seconds;
		cooldownInterval = setInterval(() => {
			cooldownSeconds -= 1;
			if (cooldownSeconds <= 0) {
				cooldownSeconds = 0;
				if (cooldownInterval) clearInterval(cooldownInterval);
			}
		}, 1000);
	}

	async function loadSession() {
		loading = true;
		try {
			authPlayer = await loadAuthPlayer();
		} catch (err) {
			console.warn('Falha ao carregar a sessão.', err);
		} finally {
			loading = false;
		}
	}

	async function resendVerification() {
		errorMsg = '';
		message = '';

		try {
			const response = await clientResponse.api.auth['verify-email'].$post();
			if (!response.ok && response.status === 429) {
				const match = response.message.match(/(\d+)s/);
				startCooldown(match ? parseInt(match[1]) : 60);
				errorMsg = match
					? `Aguarde ${match[1]}s antes de solicitar outro email.`
					: 'Aguarde antes de solicitar outro email.';
				return;
			}
			if (!response.ok) {
				throw new Error(response.message || `Erro ${response.status}`);
			}

			const result = response.data;
			message = result.sent
				? 'Link de verificação enviado.'
				: result.alreadyVerified
					? 'Seu email já está verificado.'
					: 'Não foi possível enviar o link agora. Tente novamente em instantes.';
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao reenviar verificação.';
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
	<title>Verificar email — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Verificação de email"
		title="Confirme o status do seu email"
		description="Gerencie seu link de verificação e libere o leaderboard institucional quando aplicável."
	/>

	{#if loading}
		<Panel><p class="muted">Carregando conta…</p></Panel>
	{:else}
		<div class="auth-grid">
			<Panel>
				{#if authPlayer}
					<AuthAccountPanel
						{authPlayer}
						onLogout={handleLogout}
						verificationAction={authPlayer.emailVerified ? 'none' : 'resend'}
						onResendVerification={resendVerification}
						resendCooldownSeconds={cooldownSeconds}
						showRecoverLink={false}
					/>

					{#if authPlayer.emailVerified}
						<div class="account-notice">
							<Notice tone="brand">
								<span class="notice-line">
									<CircleCheck size={18} aria-hidden="true" />
									<span
										>Seu email está verificado. Se ele pertencer à UFOP, o leaderboard institucional
										já está liberado.</span
									>
								</span>
							</Notice>
						</div>
					{:else}
						<div class="account-notice">
							<Notice tone="warning">
								<span class="notice-line">
									<TriangleAlert size={18} aria-hidden="true" />
									<span
										>Seu email ainda não foi verificado. Você já pode usar o rankeado, mas o
										institucional só aparece após a verificação.</span
									>
								</span>
							</Notice>
						</div>
					{/if}
				{:else if verifiedStatus === 'true'}
					<div class="form">
						<p class="eyebrow">Verificação de email</p>
						<h2>Email verificado</h2>
						<p class="muted">Seu email foi confirmado com sucesso. Agora você já pode entrar.</p>
						<div class="account-actions">
							<Button href="/login">Ir para login</Button>
							<Button href="/signup" variant="secondary">Criar conta</Button>
						</div>
					</div>
				{:else}
					<div class="form">
						<p class="eyebrow">Verificação de email</p>
						<h2>Entre para verificar seu email</h2>
						<p class="muted">
							Faça login para reenviar o link de verificação ou gerenciar sua conta autenticada.
						</p>
						<div class="account-actions">
							<Button href="/login">Ir para login</Button>
							<Button href="/signup" variant="secondary">Criar conta</Button>
						</div>
					</div>
				{/if}

				{#if message}
					<p class="success">{message}</p>
				{/if}
				{#if errorMsg}
					<p class="danger">{errorMsg}</p>
				{/if}
			</Panel>

			<InstitutionalRulesPanel />
		</div>
	{/if}
</PageSection>

<style>
	.muted {
		color: var(--color-muted);
	}

	.danger {
		color: var(--color-danger);
	}

	.success {
		color: var(--color-brand);
	}

	.auth-grid,
	.form {
		display: grid;
		gap: var(--space-md);
	}

	.notice-line {
		display: flex;
		align-items: flex-start;
		gap: var(--space-sm);
	}

	.account-notice {
		margin-top: var(--space-lg);
	}

	.notice-line :global(svg) {
		flex-shrink: 0;
		margin-top: 2px;
	}
</style>
