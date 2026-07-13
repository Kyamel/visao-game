<script lang="ts">
	import {
		Button,
		EmptyState,
		List,
		ListItem,
		PageSection,
		Panel,
		SectionHeading,
		Stack,
		StatusChip,
		StatusMessage
	} from '$lib/components';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { apiFetch } from '$lib/client/api';
	import { onMount } from 'svelte';
	import { fetchAuthSession } from '$lib/client/auth';

	type Session = {
		id: string;
		user_agent: string | null;
		created_at: string;
		last_seen_at: string;
		expires_at: string;
		isCurrent: boolean;
	};

	type Device = {
		id: string;
		device_label: string;
		user_agent: string | null;
		first_seen_at: string;
		last_seen_at: string;
	};

	let authenticated = $state(false);
	let loading = $state(true);
	let sessions = $state<Session[]>([]);
	let devices = $state<Device[]>([]);
	let errorMsg = $state('');
	let deletingSession = $state<string | null>(null);
	let deletingDevice = $state<string | null>(null);

	function formatDatetime(iso: string) {
		return new Date(iso).toLocaleString('pt-BR', {
			day: '2-digit',
			month: '2-digit',
			year: '2-digit',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	async function load() {
		loading = true;
		errorMsg = '';
		try {
			const session = await fetchAuthSession();
			if (!session.player) {
				authenticated = false;
				return;
			}
			authenticated = true;

			const [sessionsRes, devicesRes] = await Promise.all([
				apiFetch('/api/auth/sessions'),
				apiFetch('/api/auth/devices')
			]);

			if (!sessionsRes.ok || !devicesRes.ok) throw new Error('Falha ao carregar dados.');

			sessions = await sessionsRes.json();
			devices = await devicesRes.json();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha inesperada.';
		} finally {
			loading = false;
		}
	}

	async function terminateSession(id: string) {
		deletingSession = id;
		try {
			const res = await apiFetch(`/api/auth/sessions/${id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			sessions = sessions.filter((s) => s.id !== id);
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao encerrar sessão.';
		} finally {
			deletingSession = null;
		}
	}

	async function deleteDevice(id: string) {
		deletingDevice = id;
		try {
			const res = await apiFetch(`/api/auth/devices/${id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			devices = devices.filter((d) => d.id !== id);
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha ao remover dispositivo.';
		} finally {
			deletingDevice = null;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<svelte:head>
	<title>Sessões e dispositivos — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Segurança"
		title="Sessões e dispositivos"
		description="Gerencie onde sua conta está conectada e quais dispositivos são reconhecidos."
	/>

	{#if loading}
		<Panel><StatusMessage>Carregando…</StatusMessage></Panel>
	{:else if !authenticated}
		<Panel>
			<EmptyState message="Você precisa estar autenticado para ver esta página.">
				{#snippet action()}
					<Button href="/login">
							<LogIn size={18} aria-hidden="true" />
							Entrar
						</Button>
				{/snippet}
			</EmptyState>
		</Panel>
	{:else}
		<Stack gap="md">
			{#if errorMsg}
				<StatusMessage variant="danger">{errorMsg}</StatusMessage>
			{/if}

			<Panel>
				<Stack gap="md">
					<h3 class="section-title">Sessões ativas</h3>
					{#if sessions.length === 0}
						<StatusMessage>Nenhuma sessão ativa.</StatusMessage>
					{:else}
						<List>
							{#each sessions as s (s.id)}
								<ListItem>
									{#snippet label()}{s.user_agent ?? 'Dispositivo desconhecido'}{/snippet}
									{#snippet badge()}
										{#if s.isCurrent}<StatusChip variant="current">Esta sessão</StatusChip>{/if}
									{/snippet}
									{#snippet meta()}
										Iniciada em {formatDatetime(s.created_at)} · Última atividade {formatDatetime(
											s.last_seen_at
										)}
									{/snippet}
									{#snippet action()}
										<Button
											variant="danger"
											disabled={s.isCurrent || deletingSession === s.id}
											onclick={() => void terminateSession(s.id)}
										>
											<LogOut size={16} aria-hidden="true" />
											{deletingSession === s.id ? 'Encerrando…' : 'Encerrar'}
										</Button>
									{/snippet}
								</ListItem>
							{/each}
						</List>
					{/if}
				</Stack>
			</Panel>

			<Panel>
				<Stack gap="md">
					<h3 class="section-title">Dispositivos conhecidos</h3>
					<StatusMessage>
						Dispositivos reconhecidos não geram alerta de novo login. Remova os que não reconhecer.
					</StatusMessage>
					{#if devices.length === 0}
						<StatusMessage>Nenhum dispositivo registrado.</StatusMessage>
					{:else}
						<List>
							{#each devices as d (d.id)}
								<ListItem>
									{#snippet label()}{d.device_label}{/snippet}
									{#snippet meta()}
										Primeira vez em {formatDatetime(d.first_seen_at)} · Visto por último em {formatDatetime(
											d.last_seen_at
										)}
									{/snippet}
									{#snippet action()}
										<Button
											variant="danger"
											disabled={deletingDevice === d.id}
											onclick={() => void deleteDevice(d.id)}
										>
											<Trash2 size={16} aria-hidden="true" />
											{deletingDevice === d.id ? 'Removendo…' : 'Remover'}
										</Button>
									{/snippet}
								</ListItem>
							{/each}
						</List>
					{/if}
				</Stack>
			</Panel>
		</Stack>
	{/if}
</PageSection>

<style>
	.section-title {
		margin: 0 0 var(--space-md);
	}
</style>
