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
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import Check from '@lucide/svelte/icons/check';
	import { onMount } from 'svelte';
	import { COURSE_LABELS } from '$lib/constants';
	import { resolve } from '$app/paths';
	import { fetchAuthSession } from '$lib/client/auth';
	import type { AuthPlayer, FollowerEntry } from '$lib/types';
	import { formatScore, formatDate } from '$lib/client/format';

	let authPlayer = $state<AuthPlayer | null>(null);
	let followers = $state<FollowerEntry[]>([]);
	let loading = $state(true);
	let errorMsg = $state('');
	let followLoadingId = $state<string | null>(null);

	async function load() {
		loading = true;
		errorMsg = '';
		followers = [];
		try {
			const session = await fetchAuthSession();
			authPlayer = session.player;
			if (!session.player) {
				return;
			}

			const res = await fetch('/api/followed');
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			const data = (await res.json()) as { followers: FollowerEntry[] };
			followers = data.followers;
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Falha inesperada';
		} finally {
			loading = false;
		}
	}

	function fmtDate(iso: string) {
		return formatDate(iso);
	}

	async function followBack(targetId: string) {
		followLoadingId = targetId;
		try {
			const res = await fetch('/api/follow', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ followedId: targetId })
			});
			if (!res.ok) throw new Error(`Erro ${res.status}`);
			followers = followers.map((entry) =>
				entry.playerId === targetId ? { ...entry, isFollowing: true } : entry
			);
		} catch (err) {
			console.warn('Falha ao seguir de volta.', err);
		} finally {
			followLoadingId = null;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<svelte:head>
	<title>Seguidores — Visão Júnior</title>
</svelte:head>

<PageSection>
	<SectionHeading
		eyebrow="Comunidade"
		title="Seguidores"
		description="Contas autenticadas que seguem o seu perfil."
	/>

	{#if !authPlayer && !loading}
		<Panel>
			<EmptyState message="Você precisa entrar na sua conta para ver seguidores.">
				{#snippet action()}
					<Button href="/login">Entrar agora</Button>
				{/snippet}
			</EmptyState>
		</Panel>
	{:else if loading}
		<Panel><StatusMessage>Carregando…</StatusMessage></Panel>
	{:else if errorMsg}
		<Panel variant="error"><StatusMessage variant="danger">{errorMsg}</StatusMessage></Panel>
	{:else if followers.length === 0}
		<Panel>
			<StatusMessage>Ainda não tem seguidores. Compartilhe seu perfil e pontue alto.</StatusMessage>
		</Panel>
	{:else}
		<Panel>
			<DataTable caption="Jogadores que seguem você">
				<thead>
						<tr>
							<th scope="col">#</th>
							<th scope="col">Jogador</th>
							<th scope="col">Curso</th>
							<th scope="col">Status</th>
							<th scope="col">Melhor score</th>
							<th scope="col">Segue desde</th>
							<th scope="col"><span class="sr-only">Ações</span></th>
						</tr>
					</thead>
					<tbody>
						{#each followers as entry (entry.playerId)}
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
									{#if entry.playerId !== authPlayer?.id}
										<button
											class={`follow-btn${entry.isFollowing ? ' follow-btn--active' : ''}`}
											disabled={entry.isFollowing || followLoadingId === entry.playerId}
											onclick={() => entry.playerId && followBack(entry.playerId)}
										>
											{#if entry.isFollowing}
												<Check size={15} aria-hidden="true" />
												Seguindo
											{:else}
												<UserPlus size={15} aria-hidden="true" />
												Seguir de volta
											{/if}
										</button>
									{/if}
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

	.follow-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-xs);
		border: none;
		border-radius: var(--radius-sm);
		padding: 6px var(--space-sm);
		background: var(--color-brand);
		color: var(--color-on-brand);
		font-size: var(--text-xs);
		font-weight: var(--fw-bold);
		cursor: pointer;
	}

	.follow-btn--active {
		background: var(--color-surface);
		color: var(--color-muted);
		cursor: default;
	}
</style>
