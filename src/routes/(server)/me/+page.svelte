<script lang="ts">
	import {
		Button,
		EmptyState,
		PageSection,
		Panel,
		SectionHeading,
		Stack,
		StatGrid,
		StatusChip,
		StatusMessage
	} from '$lib/components';
	import Users from '@lucide/svelte/icons/users';
	import UserRoundCheck from '@lucide/svelte/icons/user-round-check';
	import IdCard from '@lucide/svelte/icons/id-card';
	import MonitorSmartphone from '@lucide/svelte/icons/monitor-smartphone';
	import MailCheck from '@lucide/svelte/icons/mail-check';
	import LogIn from '@lucide/svelte/icons/log-in';
	import { onMount } from 'svelte';
	import RunHistoryTable from '$lib/views/data/RunHistoryTable.svelte';
	import { COURSE_LABELS } from '$lib/constants';
	import { fetchAuthSession } from '$lib/client/auth';
	import type { AuthPlayer, PlayerProfile, PaginatedRuns, RunHistorySort } from '$lib/types';
	import { formatScore } from '$lib/client/format';
	import { rpc } from '$lib/client/rpc';

	let authPlayer = $state<AuthPlayer | null>(null);
	let profile = $state<PlayerProfile | null>(null);
	let loading = $state(true);
	let errorMsg = $state('');

	let runs = $state<PaginatedRuns | null>(null);
	let runsLoading = $state(false);
	let runsError = $state('');
	let runsPage = $state(1);
	let runsSort = $state<RunHistorySort>('recent');

	async function loadProfile() {
		loading = true;
		errorMsg = '';
		try {
			const session = await fetchAuthSession();
			authPlayer = session.player;
			if (!session.player) {
				profile = null;
				return;
			}

			localStorage.setItem('vj_player_id', session.player.id);
			profile = await rpc.getPlayerProfile({
				params: { playerId: session.player.id }
			});
			await loadRuns(session.player.id, runsPage);
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			loading = false;
		}
	}

	async function loadRuns(playerId = authPlayer?.id, page = runsPage, sort = runsSort) {
		if (!playerId) return;
		runsLoading = true;
		runsError = '';
		try {
			runs = await rpc.listPlayerRuns({
				params: { playerId },
				query: { page, perPage: 50, sort }
			});
		} catch (err) {
			runsError = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			runsLoading = false;
		}
	}

	function handleRunsSortChange(nextSort: RunHistorySort) {
		runsSort = nextSort;
		runsPage = 1;
		void loadRuns(authPlayer?.id, 1, nextSort);
	}

	function fmtDuration(secs: number) {
		const h = Math.floor(secs / 3600);
		const m = Math.floor((secs % 3600) / 60);
		if (h > 0) return `${h}h ${m}m`;
		if (m > 0) return `${m}m ${secs % 60}s`;
		return `${secs}s`;
	}

	const stats = $derived(
		profile
			? [
					{ value: profile.rankRanked ? `#${profile.rankRanked}` : '—', label: 'Rank rankeado' },
					{
						value: profile.rankInstitutional ? `#${profile.rankInstitutional}` : '—',
						label: 'Rank institucional'
					},
					{ value: formatScore(profile.bestScore), label: 'Melhor score' },
					{ value: formatScore(Math.round(profile.avgScore)), label: 'Score medio' },
					{ value: fmtDuration(profile.totalPlaytimeSecs), label: 'Tempo total' },
					{ value: String(profile.playCount), label: 'Partidas' }
				]
			: []
	);

	onMount(() => {
		void loadProfile();
	});
</script>

<svelte:head>
	<title>Meu perfil — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Meu perfil"
		title="Seu perfil"
		description="Seu nome único, seu histórico de partidas e sua posição nos placares autenticados."
	/>

	{#if loading}
		<Panel><StatusMessage>Carregando conta…</StatusMessage></Panel>
	{:else if errorMsg}
		<Panel variant="error"><StatusMessage variant="danger">{errorMsg}</StatusMessage></Panel>
	{:else if !authPlayer || !profile}
		<Panel>
			<EmptyState message="Você ainda não está autenticado.">
				{#snippet action()}
					<Button href="/login">
						<LogIn size={18} aria-hidden="true" />
						Entrar ou criar conta
					</Button>
				{/snippet}
			</EmptyState>
		</Panel>
	{:else}
		<Stack gap="md">
			<Panel>
				<Stack gap="sm">
					<h2 class="profile-name">{profile.name}</h2>
					<Stack direction="row" gap="sm" align="center">
						<StatusMessage>
							{COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
						</StatusMessage>
						<StatusChip variant="verified">Conta autenticada</StatusChip>
						{#if profile.institutional}
							<StatusChip variant="verified">UFOP verificado</StatusChip>
						{/if}
					</Stack>

					<StatusMessage>{profile.email ?? authPlayer.email ?? 'Sem email'}</StatusMessage>

					<StatGrid {stats} />

					<Stack direction="row" gap="sm">
						<Button href="/following" variant="secondary">
							<UserRoundCheck size={18} aria-hidden="true" />
							Seguindo
						</Button>
						<Button href="/followed" variant="secondary">
							<Users size={18} aria-hidden="true" />
							Seguidores
						</Button>
						<Button href={`/player/${authPlayer.id}`} variant="secondary">
							<IdCard size={18} aria-hidden="true" />
							Perfil público
						</Button>
						<Button href="/sessions" variant="secondary">
							<MonitorSmartphone size={18} aria-hidden="true" />
							Sessões e dispositivos
						</Button>
						{#if !profile.emailVerified}
							<Button href="/verify" variant="secondary">
								<MailCheck size={18} aria-hidden="true" />
								Verificar email
							</Button>
						{/if}
					</Stack>
				</Stack>
			</Panel>

			<Panel>
				<RunHistoryTable
					{runs}
					title="Histórico de partidas"
					page={runsPage}
					perPage={50}
					sort={runsSort}
					loading={runsLoading}
					error={runsError}
					onSortChange={handleRunsSortChange}
					onPageChange={(p) => {
						runsPage = p;
						void loadRuns(authPlayer?.id, p);
					}}
				/>
			</Panel>
		</Stack>
	{/if}
</PageSection>

<style>
	.profile-name {
		margin: 0;
	}
</style>
