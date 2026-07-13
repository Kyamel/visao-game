<script lang="ts">
	import { Button, Field, PageSection, Panel, SectionHeading, Stack, StatusMessage } from '$lib/components';
	import Send from '@lucide/svelte/icons/send';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { page } from '$app/state';
	import { persistPlayer, readErrorMessage } from '$lib/client/auth-page';

	const resetTokenFromUrl = page.url.searchParams.get('token') ?? '';
	const isResetFlow = resetTokenFromUrl.length > 0;

	let message = $state('');
	let errorMsg = $state('');
	let forgotLogin = $state('');
	let resetToken = $state(resetTokenFromUrl);
	let resetPassword = $state('');
	let resetPasswordConfirm = $state('');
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

	async function submitPasswordResetRequest() {
		errorMsg = '';
		message = '';

		try {
			const response = await fetch('/api/auth/password-reset/request', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ login: forgotLogin })
			});

			if (response.status === 429) {
				const text = await response.text();
				const match = text.match(/(\d+)s/);
				startCooldown(match ? parseInt(match[1]) : 60);
				errorMsg = match
					? `Aguarde ${match[1]}s antes de solicitar outro email.`
					: 'Aguarde antes de solicitar outro email.';
				return;
			}
			if (!response.ok) {
				throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
			}

			message = 'Se a conta existir, enviaremos um link de redefinição para o email cadastrado.';
			forgotLogin = '';
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao solicitar redefinição.';
		}
	}

	async function submitPasswordResetConfirm() {
		errorMsg = '';
		message = '';

		if (!resetToken) {
			errorMsg = 'Link de redefinição inválido.';
			return;
		}

		if (resetPassword !== resetPasswordConfirm) {
			errorMsg = 'As senhas não conferem.';
			return;
		}

		try {
			const response = await fetch('/api/auth/password-reset/confirm', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					token: resetToken,
					password: resetPassword,
					passwordConfirm: resetPasswordConfirm
				})
			});

			if (!response.ok) {
				throw new Error(await readErrorMessage(response, `Erro ${response.status}`));
			}

			persistPlayer(null);
			window.location.href = '/login?reset=success';
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao redefinir a senha.';
		}
	}
</script>

<svelte:head>
	<title>Recuperar conta — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Recuperação de senha"
		title={isResetFlow ? 'Defina uma nova senha' : 'Recupere sua conta'}
		description={isResetFlow
			? 'Escolha uma nova senha para recuperar o acesso à sua conta.'
			: 'Peça um link de redefinição usando seu email ou nome de jogador.'}
	/>

	<Stack gap="md">
		<Panel>
			<Stack gap="md">
				<div>
					<p class="eyebrow">Recuperação de senha</p>
					<h2 class="panel-title">
						{isResetFlow ? 'Definir nova senha' : 'Esqueceu sua senha?'}
					</h2>
				</div>
				<StatusMessage>
					{#if isResetFlow}
						Escolha uma nova senha para recuperar o acesso à sua conta.
					{:else}
						Informe seu email ou nome de jogador e enviaremos um link de redefinição.
					{/if}
				</StatusMessage>

				{#if isResetFlow}
					<Field
						label="Nova senha"
						bind:value={resetPassword}
						type="password"
						autocomplete="new-password"
						placeholder="Mínimo de 8 caracteres"
					/>

					<Field
						label="Confirmar nova senha"
						bind:value={resetPasswordConfirm}
						type="password"
						autocomplete="new-password"
						placeholder="Repita a nova senha"
					/>

					<Stack direction="row" gap="sm" align="start">
						<Button onclick={submitPasswordResetConfirm}>
							<KeyRound size={18} aria-hidden="true" />
							Salvar nova senha
						</Button>
						<Button variant="secondary" href="/login">
							<ArrowLeft size={18} aria-hidden="true" />
							Voltar ao login
						</Button>
					</Stack>
				{:else}
					<Field
						label="Email ou nome de jogador"
						bind:value={forgotLogin}
						type="text"
						autocomplete="username"
						placeholder="voce@exemplo.com ou seu_nome"
					/>

					<Stack direction="row" gap="sm" align="start">
						<Button onclick={submitPasswordResetRequest} disabled={cooldownSeconds > 0}>
							{#if cooldownSeconds > 0}
								Aguardar {cooldownSeconds}s
							{:else}
								<Send size={17} aria-hidden="true" />
								Enviar link
							{/if}
						</Button>
						<Button variant="secondary" href="/login">
							<ArrowLeft size={18} aria-hidden="true" />
							Voltar ao login
						</Button>
					</Stack>
				{/if}

				{#if message}
					<StatusMessage variant="success">{message}</StatusMessage>
				{/if}
				{#if errorMsg}
					<StatusMessage variant="danger">{errorMsg}</StatusMessage>
				{/if}
			</Stack>
		</Panel>

		<Panel>
			<h3>Como funciona</h3>
			<ul class="rules">
				<li>Links de redefinição são de uso único e expiram automaticamente.</li>
				<li>Depois da troca de senha, sessões antigas são encerradas por segurança.</li>
				<li>Se o email não chegar, confira a caixa de spam e tente novamente.</li>
			</ul>
		</Panel>
	</Stack>
</PageSection>

<style>
	.eyebrow {
		margin: 0;
		color: var(--color-brand);
		font-size: var(--text-xs);
		font-weight: var(--fw-bold);
		text-transform: uppercase;
		letter-spacing: 0.16em;
	}

	.panel-title {
		margin: 4px 0 0;
	}

	.rules {
		margin: 0;
		padding-left: 18px;
	}

	.rules li + li {
		margin-top: 10px;
	}
</style>
