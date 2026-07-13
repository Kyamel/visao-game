<script lang="ts">
	import { DataTable, Pagination, ShareButton, StatusMessage } from '$lib/components';
	import Play from '@lucide/svelte/icons/play';
	import Clock3 from '@lucide/svelte/icons/clock-3';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { resolve } from '$app/paths';
	import type { PaginatedRuns, RunHistorySort } from '$lib/types';
	import { formatScore } from '$lib/client/format';

	let {
		runs,
		page,
		perPage = 50,
		sort = 'recent',
		title = undefined,
		loading,
		error,
		onPageChange,
		onSortChange
	}: {
		runs: PaginatedRuns | null;
		page: number;
		perPage?: number;
		sort?: RunHistorySort;
		title?: string;
		loading: boolean;
		error: string;
		onPageChange: (p: number) => void;
		onSortChange?: (sort: RunHistorySort) => void;
	} = $props();

	function fmtDuration(secs: number) {
		const h = Math.floor(secs / 3600);
		const m = Math.floor((secs % 3600) / 60);
		const s = secs % 60;
		if (h > 0) return `${h}h ${m}m`;
		if (m > 0) return `${m}m ${s}s`;
		return `${s}s`;
	}

	function fmtDate(iso: string) {
		return new Date(iso).toLocaleDateString('pt-BR', {
			day: '2-digit',
			month: '2-digit',
			year: '2-digit',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	const effectivePerPage = $derived(runs?.perPage ?? perPage);
	const totalPages = $derived(runs ? Math.ceil(runs.total / effectivePerPage) : 1);

	function fmtEndReason(run: PaginatedRuns['runs'][number]) {
		if (run.validationStatus === 'receiving') return 'Em andamento';
		if (run.validationStatus === 'processing') return 'Validando';
		if (run.validationStatus === 'queued') return 'Na fila';
		return run.endReason;
	}

	function setSort(nextSort: RunHistorySort) {
		if (nextSort === sort) return;
		onSortChange?.(nextSort);
	}
</script>

{#if title || onSortChange}
	<div class="history-header">
		{#if title}
			<h3 class="history-title">{title}</h3>
		{/if}

		{#if onSortChange}
			<div class="sort-control" role="group" aria-label="Ordenar histórico">
				<button
					class:active={sort === 'recent'}
					aria-pressed={sort === 'recent'}
					onclick={() => setSort('recent')}
				>
					<Clock3 size={16} aria-hidden="true" />
					Recentes
				</button>
				<button
					class:active={sort === 'score'}
					aria-pressed={sort === 'score'}
					onclick={() => setSort('score')}
				>
					<Trophy size={16} aria-hidden="true" />
					Melhores scores
				</button>
			</div>
		{/if}
	</div>
{/if}

{#if loading}
	<StatusMessage>Carregando partidas…</StatusMessage>
{:else if error}
	<StatusMessage variant="danger">{error}</StatusMessage>
{:else if !runs || runs.runs.length === 0}
	<StatusMessage>Nenhuma partida encontrada.</StatusMessage>
{:else}
	<DataTable caption="Histórico de partidas">
		<thead>
			<tr>
				<th scope="col">#</th>
				<th scope="col">Score</th>
				<th scope="col">Duração</th>
				<th scope="col">Fim</th>
				<th scope="col">Versão</th>
				<th scope="col">Data</th>
				<th scope="col"><span class="sr-only">Replay</span></th>
				<th scope="col"><span class="sr-only">Compartilhar</span></th>
			</tr>
		</thead>
		<tbody>
			{#each runs.runs as run, i (run.id)}
				<tr>
					<td class="muted">{(page - 1) * effectivePerPage + i + 1}</td>
					<td><strong>{formatScore(run.score)}</strong></td>
					<td class="muted">{fmtDuration(run.durationSecs)}</td>
					<td class="muted sm">{fmtEndReason(run)}</td>
					<td class="muted sm">{run.leaderboardVersion}</td>
					<td class="muted sm">{fmtDate(run.finishedAt)}</td>
					<td>
						{#if run.validationStatus === 'validated'}
							<a
								href={resolve(`/replay/${run.id}`)}
								class="replay-link"
								aria-label="Ver replay desta partida"
								title="Ver replay"
							>
								<Play size={16} aria-hidden="true" />
							</a>
						{:else}
							<span class="muted sm">—</span>
						{/if}
					</td>
					<td>
						{#if run.validationStatus === 'validated'}
							<ShareButton runId={run.id} score={run.score} iconOnly />
						{:else}
							<span class="muted sm">—</span>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</DataTable>

	<Pagination {page} {totalPages} {onPageChange} />
{/if}

<style>
	.history-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-md);
		margin-block-end: var(--space-md);
		flex-wrap: wrap;
	}

	.history-title {
		margin: 0;
	}

	.sort-control {
		display: inline-flex;
		gap: 4px;
		padding: 4px;
		border: 1px solid var(--color-white-alpha-10);
		border-radius: var(--radius-sm);
		background: var(--color-white-alpha-6);
	}

	.sort-control button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: 0;
		border-radius: calc(var(--radius-sm) - 2px);
		background: transparent;
		color: var(--color-muted);
		padding: 8px 12px;
		font: inherit;
		font-weight: var(--fw-bold);
		cursor: pointer;
	}

	.sort-control button.active {
		background: var(--color-brand);
		color: var(--color-on-brand);
	}

	.replay-link {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 30px;
		height: 30px;
		border-radius: var(--radius-sm);
		background: var(--color-brand-light);
		color: var(--color-brand-dark);
		font-size: var(--text-sm);
		transition: background var(--transition-fast);
	}
	.replay-link:hover {
		background: var(--color-brand-alpha-30);
	}

	@media (max-width: 520px) {
		.history-header {
			align-items: stretch;
		}

		.sort-control {
			width: 100%;
			display: grid;
			grid-template-columns: 1fr 1fr;
		}

		.sort-control button {
			min-width: 0;
			padding-inline: 8px;
		}
	}
</style>
