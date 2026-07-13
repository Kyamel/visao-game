<script lang="ts">
	import {
		Button,
		DataTable,
		EmptyState,
		PageSection,
		Panel,
		SectionHeading,
		StatusChip,
		StatusMessage
	} from '$lib/components';
	import UserMinus from '@lucide/svelte/icons/user-minus';
	import { onMount } from 'svelte';
	import { COURSE_LABELS } from '$lib/constants';
	import { resolve } from '$app/paths';
	import { fetchAuthSession } from '$lib/client/auth';
	import type { AuthPlayer, FollowingEntry } from '$lib/types';
	import { formatScore, formatDate } from '$lib/client/format';

	let authPlayer = $state<AuthPlayer | null>(null);
	let following = $state<FollowingEntry[]>([]);
	let loading = $state(true);
	let errorMsg = $state('');
	let unfollowingId = $state<string | null>(null);

	async function load() {
		loading = true;
		errorMsg = '';
		following = [];
		try {
			const session = await fetchAuthSession();
			authPlayer = session.player;
			if (!session.player) {
				return;
			}

			const res = await fetch('/api/following');
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			const data = (await res.json()) as { following: FollowingEntry[] };
			following = data.following;
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			loading = false;
		}
	}

	async function unfollow(followedId: string) {
		unfollowingId = followedId;
		try {
			const res = await fetch('/api/follow', {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ followedId })
			});
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			following = following.filter((entry) => entry.playerId !== followedId);
		} catch (err) {
			console.warn('Falha ao deixar de seguir.', err);
		} finally {
			unfollowingId = null;
		}
	}

	function fmtDate(iso: string) {
		return formatDate(iso);
	}

	onMount(() => {
		void load();
	});
</script>

<svelte:head>
	<title>Seguindo — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Comunidade"
		title="Seguindo"
		description="Contas autenticadas que você segue, rankeadas pela melhor run."
	/>

	{#if !authPlayer && !loading}
		<Panel>
			<EmptyState message="Você precisa entrar na sua conta para seguir outros jogadores.">
				{#snippet action()}
					<Button href="/login">Entrar agora</Button>
				{/snippet}
			</EmptyState>
		</Panel>
	{:else if loading}
		<Panel><StatusMessage>Carregando…</StatusMessage></Panel>
	{:else if errorMsg}
		<Panel variant="error"><StatusMessage variant="danger">{errorMsg}</StatusMessage></Panel>
	{:else if following.length === 0}
		<Panel>
			<StatusMessage>
				Você ainda não segue ninguém. Encontre jogadores no <a
					class="inline-a"
					href={resolve('/leaderboard')}>leaderboard</a
				> e clique no perfil deles.
			</StatusMessage>
		</Panel>
	{:else}
		<Panel>
			<DataTable caption="Jogadores que você segue">
					<thead>
						<tr>
							<th scope="col">#</th>
							<th scope="col">Jogador</th>
							<th scope="col">Curso</th>
							<th scope="col">Status</th>
							<th scope="col">Melhor score</th>
							<th scope="col">Seguindo desde</th>
							<th scope="col"><span class="sr-only">Ações</span></th>
						</tr>
					</thead>
					<tbody>
						{#each following as entry (entry.playerId)}
							<tr>
								<td><span class="rank-badge">{entry.rank}</span></td>
								<td>
									<a href={resolve(`/player/${entry.playerId}`)} class="player-link">
										<strong>{entry.name}</strong>
									</a>
								</td>
								<td class="muted sm">{COURSE_LABELS[entry.course] ?? entry.course}</td>
								<td>
									<StatusChip variant={entry.institutional ? 'verified' : 'default'}>
										{entry.institutional ? 'Conta UFOP' : 'Conta'}
									</StatusChip>
								</td>
								<td><strong>{formatScore(entry.score)}</strong></td>
								<td class="muted sm">{fmtDate(entry.followedAt)}</td>
								<td>
									<button
										class="unfollow-btn"
										disabled={unfollowingId === entry.playerId}
										onclick={() => entry.playerId && unfollow(entry.playerId)}
										aria-label={`Deixar de seguir ${entry.name}`}
										title="Deixar de seguir"
									>
										<UserMinus size={16} aria-hidden="true" />
									</button>
								</td>
							</tr>
						{/each}
					</tbody>
			</DataTable>
		</Panel>
	{/if}
</PageSection>

<style>



	.rank-badge {
		min-width: 34px;
		height: 34px;
		border-radius: var(--radius-full);
		background: var(--color-brand-light);
		color: var(--color-brand-dark);
		display: inline-grid;
		place-items: center;
		font-weight: var(--fw-900);
	}

	.player-link {
		color: inherit;
		text-decoration: none;
	}
	.player-link:hover strong {
		color: var(--color-brand);
		text-decoration: underline;
	}

	.unfollow-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		background: var(--color-danger-bg);
		border: 1px solid var(--color-danger-border);
		border-radius: var(--radius-sm);
		color: var(--color-danger);
		padding: 6px;
		cursor: pointer;
	}
</style>
