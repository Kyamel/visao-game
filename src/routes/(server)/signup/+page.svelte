<script lang="ts">
	import { Button, Field, Notice, PageSection, Panel, SectionHeading, Stack, StatusMessage } from '$lib/components';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import AuthAccountPanel from '$lib/views/auth/AuthAccountPanel.svelte';
	import AuthHowItWorksPanel from '$lib/views/auth/AuthHowItWorksPanel.svelte';
	import { logout } from '$lib/client/auth';
	import { loadAuthPlayer, persistPlayer, readErrorMessage } from '$lib/client/auth-page';
	import { readPendingAuthRun, submitPendingAuthRun } from '$lib/client/pending-auth-run';
	import { COURSE_LABELS, COURSES } from '$lib/constants';
	import type { AuthPlayer, AuthSessionResponse } from '$lib/types';

	let authPlayer = $state<AuthPlayer | null>(null);
	let loading = $state(true);
	let message = $state('');
	let errorMsg = $state('');
	let registerUsername = $state('');
	let registerCourse = $state('nenhum');
	let registerEmail = $state('');
	let registerPassword = $state('');
	let pendingRunNotice = $derived(readPendingAuthRun() !== null);

	async function finalizePendingRun() {
		if (!readPendingAuthRun()) return;

		try {
			const result = await submitPendingAuthRun();
			if (result) {
				message = 'Conta criada e sua última run foi vinculada à conta com sucesso.';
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

	async function submitRegister() {
		errorMsg = '';
		message = '';

		try {
			const response = await fetch('/api/auth/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					username: registerUsername,
					course: registerCourse,
					email: registerEmail,
					password: registerPassword
				})
			});

			if (!response.ok) {
				throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
			}

			const session = (await response.json()) as AuthSessionResponse;
			authPlayer = session.player;
			persistPlayer(session.player);
			message =
				session.verificationEmailSent === false
					? 'Conta criada, mas não foi possível enviar o email de verificação agora. Você pode pedir um novo link na página de verificação.'
					: 'Conta criada. Verifique seu email para ativá-la por completo.';
			await finalizePendingRun();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao criar conta.';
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
	<title>Criar conta — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Criar conta"
		title="Entre nos placares autenticados"
		description="Crie sua conta com nome único e verifique seu email."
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
						<Notice>Ao criar a conta, sua última run pendente será vinculada automaticamente.</Notice>
					{/if}

					<Field
						label="Nome único"
						bind:value={registerUsername}
						type="text"
						autocomplete="username"
						placeholder="seu_nome"
					/>

					<label class="select-field">
						<span>Curso (opcional)</span>
						<select bind:value={registerCourse}>
							{#each COURSES as course (course)}
								<option value={course}>{COURSE_LABELS[course]}</option>
							{/each}
						</select>
					</label>

					<Field
						label="Email"
						bind:value={registerEmail}
						type="email"
						autocomplete="email"
						placeholder="voce@exemplo.com"
					/>

					<Field
						label="Senha"
						bind:value={registerPassword}
						type="password"
						autocomplete="new-password"
						placeholder="Mínimo de 8 caracteres"
					/>

					<Button onclick={submitRegister}>
						<UserPlus size={18} aria-hidden="true" />
						Criar conta
					</Button>

					<Stack direction="row" gap="md">
						<a class="link" href={resolve('/login')}>Já tenho conta</a>
						<a class="link" href={resolve('/recover')}>Esqueci minha senha</a>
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
	.select-field {
		display: grid;
		gap: var(--space-xs);
		font-size: var(--text-sm);
	}

	select {
		width: 100%;
		min-height: 48px;
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		padding: 0 14px;
		background: var(--color-input-bg);
		color: var(--color-text);
	}

	.link {
		color: var(--color-brand);
		font-size: var(--text-sm);
		text-decoration: none;
	}

	.link:hover {
		text-decoration: underline;
	}
</style>
