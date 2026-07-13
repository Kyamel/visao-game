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
	import { afterNavigate } from '$app/navigation';
	import RunHistoryTable from '$lib/views/data/RunHistoryTable.svelte';
	import { COURSE_LABELS } from '$lib/constants';
	import { fetchAuthSession } from '$lib/client/auth';
	import type { AuthPlayer, PlayerProfile, PaginatedRuns, RunHistorySort } from '$lib/types';
	import { formatScore } from '$lib/client/format';
	import { rpc } from '$lib/client/rpc';

	interface ProfileWithFollow extends PlayerProfile {
		isFollowing: boolean;
	}

	const playerId = $derived(page.params.playerId ?? '');
	let authPlayer = $state<AuthPlayer | null>(null);
	let profile = $state<ProfileWithFollow | null>(null);
	let profileLoading = $state(true);
	let profileError = $state('');

	let runs = $state<PaginatedRuns | null>(null);
	let runsLoading = $state(false);
	let runsError = $state('');
	let runsPage = $state(1);
	let runsSort = $state<RunHistorySort>('recent');

	let followLoading = $state(false);
	let loadedPlayerId = '';

	async function loadSession() {
		const session = await fetchAuthSession();
		authPlayer = session.player;
		if (session.player) {
			localStorage.setItem('vj_player_id', session.player.id);
		}
	}

	async function loadProfile(playerIdToLoad = playerId) {
		if (!playerIdToLoad) return;
		profileLoading = true;
		profileError = '';
		profile = null;
		try {
			profile = await rpc.getPlayerProfile({ params: { playerId: playerIdToLoad } });
		} catch (err) {
			profileError = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			profileLoading = false;
		}
	}

	async function loadRuns(playerIdToLoad = playerId, pageToLoad = runsPage, sortToLoad = runsSort) {
		if (!playerIdToLoad) return;
		runsLoading = true;
		runsError = '';
		try {
			runs = await rpc.listPlayerRuns({
				params: { playerId: playerIdToLoad },
				query: { page: pageToLoad, sort: sortToLoad }
			});
		} catch (err) {
			runsError = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			runsLoading = false;
		}
	}

	async function toggleFollow() {
		if (!authPlayer || !profile) return;
		followLoading = true;
		try {
			if (profile.isFollowing) {
				await rpc.unfollow({ body: { followedId: playerId } });
			} else {
				await rpc.follow({ body: { followedId: playerId } });
			}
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
		void loadRuns(playerId, p);
	}

	function handleRunsSortChange(nextSort: RunHistorySort) {
		runsSort = nextSort;
		runsPage = 1;
		void loadRuns(playerId, 1, nextSort);
	}

	onMount(() => {
		void loadSession();
	});

	afterNavigate(() => {
		if (!playerId || playerId === loadedPlayerId) return;
		loadedPlayerId = playerId;
		runsPage = 1;
		runsSort = 'recent';
		void loadProfile(playerId);
		void loadRuns(playerId, 1, 'recent');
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
				<RunHistoryTable
					{runs}
					title="Histórico de partidas"
					page={runsPage}
					sort={runsSort}
					loading={runsLoading}
					error={runsError}
					onSortChange={handleRunsSortChange}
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
</style>
