<script lang="ts">
	import {
		Button,
		PageSection,
		Panel,
		SectionHeading,
		Stack,
		StatGrid,
		StatusChip,
		StatusMessage
	} from '$lib/components';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import UserMinus from '@lucide/svelte/icons/user-minus';
	import Users from '@lucide/svelte/icons/users';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import RunHistoryTable from '$lib/views/data/RunHistoryTable.svelte';
	import { COURSE_LABELS } from '$lib/constants';
	import { fetchAuthSession } from '$lib/client/auth';
	import type { AuthPlayer, PlayerProfile, PaginatedRuns } from '$lib/types';
	import { formatScore } from '$lib/client/format';

	interface ProfileWithFollow extends PlayerProfile {
		isFollowing: boolean;
	}

	let playerId = $state('');
	let authPlayer = $state<AuthPlayer | null>(null);
	let profile = $state<ProfileWithFollow | null>(null);
	let profileLoading = $state(true);
	let profileError = $state('');

	let runs = $state<PaginatedRuns | null>(null);
	let runsLoading = $state(false);
	let runsError = $state('');
	let runsPage = $state(1);

	let followLoading = $state(false);

	async function loadSession() {
		const session = await fetchAuthSession();
		authPlayer = session.player;
		if (session.player) {
			localStorage.setItem('vj_player_id', session.player.id);
		}
	}

	async function loadProfile() {
		profileLoading = true;
		profileError = '';
		profile = null;
		try {
			const res = await fetch(`/api/player/${playerId}`);
			if (!res.ok)
				throw new Error(res.status === 404 ? 'Jogador não encontrado.' : `Erro ${res.status}`);
			profile = (await res.json()) as ProfileWithFollow;
		} catch (err) {
			profileError = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			profileLoading = false;
		}
	}

	async function loadRuns() {
		runsLoading = true;
		runsError = '';
		try {
			const res = await fetch(`/api/player/${playerId}/runs?page=${runsPage}`);
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			runs = (await res.json()) as PaginatedRuns;
		} catch (err) {
			runsError = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			runsLoading = false;
		}
	}

	async function toggleFollow() {
		if (!authPlayer || !profile) return;
		followLoading = true;
		const method = profile.isFollowing ? 'DELETE' : 'POST';
		try {
			const res = await fetch('/api/follow', {
				method,
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ followedId: playerId })
			});
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			profile = {
				...profile,
				isFollowing: !profile.isFollowing,
				followerCount: profile.followerCount + (profile.isFollowing ? -1 : 1)
			};
		} catch (err) {
			console.warn('Falha ao atualizar follow do jogador.', err);
		} finally {
			followLoading = false;
		}
	}

	function fmtDuration(secs: number) {
		const h = Math.floor(secs / 3600);
		const m = Math.floor((secs % 3600) / 60);
		const s = secs % 60;
		if (h > 0) return `${h}h ${m}m`;
		if (m > 0) return `${m}m ${s}s`;
		return `${s}s`;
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
					{ value: String(profile.playCount), label: 'Partidas' },
					{ value: String(profile.followerCount), label: 'Seguidores' }
				]
			: []
	);

	function handleRunsPageChange(p: number) {
		runsPage = p;
		loadRuns();
	}

	onMount(() => {
		void loadSession();
	});

	$effect(() => {
		const nextId = page.params.playerId ?? '';
		if (nextId === playerId) return;
		playerId = nextId;
		runsPage = 1;
		loadProfile();
		loadRuns();
	});
</script>

<svelte:head>
	<title>{profile?.name ?? 'Perfil'} — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Perfil do jogador"
		title="Perfil público"
		description="Estatísticas e histórico de partidas."
	/>

	{#if profileLoading}
		<Panel><StatusMessage>Carregando perfil…</StatusMessage></Panel>
	{:else if profileError}
		<Panel variant="error"><StatusMessage variant="danger">{profileError}</StatusMessage></Panel>
	{:else if profile}
		<Stack gap="md">
			<Panel>
				<Stack gap="sm">
					<h2 class="profile-name">{profile.name}</h2>
					<Stack direction="row" gap="sm" align="center">
						<StatusMessage>
							{COURSE_LABELS[profile.course as keyof typeof COURSE_LABELS] ?? profile.course}
						</StatusMessage>
						<StatusChip variant={profile.institutional ? 'verified' : 'default'}>
							{profile.institutional ? 'Conta UFOP' : 'Conta'}
						</StatusChip>
					</Stack>

					<StatGrid {stats} />

					{#if authPlayer && authPlayer.id === playerId}
						<Stack direction="row" gap="sm">
							<Button href="/followed" variant="secondary">
									<Users size={18} aria-hidden="true" />
									Ver seguidores
								</Button>
						</Stack>
					{/if}

					{#if authPlayer && authPlayer.id !== playerId}
						<Stack direction="row" gap="sm">
							<Button
								variant={profile.isFollowing ? 'secondary' : 'primary'}
								disabled={followLoading}
								onclick={toggleFollow}
							>
								{#if profile.isFollowing}
									<UserMinus size={18} aria-hidden="true" />
									Deixar de seguir
								{:else}
									<UserPlus size={18} aria-hidden="true" />
									Seguir
								{/if}
							</Button>
						</Stack>
					{/if}
				</Stack>
			</Panel>

			<Panel>
				<h3 class="section-title">Histórico de partidas</h3>
				<RunHistoryTable
					{runs}
					page={runsPage}
					loading={runsLoading}
					error={runsError}
					onPageChange={handleRunsPageChange}
				/>
			</Panel>
		</Stack>
	{/if}
</PageSection>

<style>
	.profile-name {
		margin: 0;
	}

	.section-title {
		margin: 0 0 var(--space-md);
	}
</style>
