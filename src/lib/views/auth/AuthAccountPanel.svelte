<script lang="ts">
	import { Button } from '$lib/components';
	import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
	import User from '@lucide/svelte/icons/user';
	import MailCheck from '@lucide/svelte/icons/mail-check';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { COURSE_LABELS } from '$lib/constants';
	import type { AuthPlayer } from '$lib/types';

	type VerificationAction = 'link' | 'resend' | 'none';

	let {
		authPlayer,
		onLogout,
		verificationAction = 'link',
		onResendVerification = undefined,
		resendCooldownSeconds = 0,
		showRecoverLink = true
	}: {
		authPlayer: AuthPlayer;
		onLogout: () => void | Promise<void>;
		verificationAction?: VerificationAction;
		onResendVerification?: (() => void | Promise<void>) | undefined;
		resendCooldownSeconds?: number;
		showRecoverLink?: boolean;
	} = $props();
</script>

<div class="account-grid">
	<div>
		<p class="eyebrow">Conta atual</p>
		<h2>{authPlayer.username}</h2>
		<p class="muted">{COURSE_LABELS[authPlayer.course] ?? authPlayer.course}</p>
		<p class="muted">{authPlayer.email ?? 'Sem email cadastrado'}</p>
	</div>

	<div class="account-actions">
		<Button href="/play" variant="main">
			<Gamepad2 size={18} aria-hidden="true" />
			Jogar
		</Button>
		<Button href="/me">
			<User size={18} aria-hidden="true" />
			Meu perfil
		</Button>

		{#if verificationAction === 'link'}
			<Button href="/verify" variant="secondary">
				<MailCheck size={18} aria-hidden="true" />
				Verificar email
			</Button>
		{:else if verificationAction === 'resend' && !authPlayer.emailVerified && onResendVerification}
			<Button
				variant="secondary"
				onclick={() => void onResendVerification()}
				disabled={resendCooldownSeconds > 0}
			>
				{#if resendCooldownSeconds > 0}
					Aguardar {resendCooldownSeconds}s
				{:else}
					<MailCheck size={18} aria-hidden="true" />
					Reenviar verificação
				{/if}
			</Button>
		{/if}

		{#if showRecoverLink}
			<Button href="/recover" variant="secondary">
				<KeyRound size={18} aria-hidden="true" />
				Redefinir senha
			</Button>
		{/if}

		<Button variant="secondary" onclick={() => void onLogout()}>
			<LogOut size={18} aria-hidden="true" />
			Sair
		</Button>
	</div>
</div>

<style>
	.account-grid {
		display: grid;
		gap: var(--space-md);
	}

	.account-actions {
		display: flex;
		gap: var(--space-sm);
		flex-wrap: wrap;
		align-items: start;
	}

	.eyebrow,
	.muted {
		margin: 0;
	}

	.muted {
		color: var(--color-muted);
	}
</style>
