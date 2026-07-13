<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let {
		page,
		totalPages,
		onPageChange
	}: {
		page: number;
		totalPages: number;
		onPageChange: (p: number) => void;
	} = $props();

	type PageItem =
		{ kind: 'page'; value: number; optional: boolean } | { kind: 'ellipsis'; key: string };

	const pageItems = $derived.by<PageItem[]>(() => {
		const safeTotal = Math.max(1, totalPages);
		const current = Math.min(Math.max(1, page), safeTotal);
		const pages = [1];
		if (safeTotal !== 1) pages.push(safeTotal);

		for (let value = current - 2; value <= current + 2; value += 1) {
			if (value >= 1 && value <= safeTotal && !pages.includes(value)) pages.push(value);
		}

		const sorted = pages.sort((a, b) => a - b);
		const items: PageItem[] = [];
		let previous = 0;

		for (const value of sorted) {
			if (previous && value - previous > 1) {
				items.push({ kind: 'ellipsis', key: `${previous}-${value}` });
			}
			items.push({
				kind: 'page',
				value,
				optional: value !== 1 && value !== safeTotal && value !== current
			});
			previous = value;
		}

		return items;
	});
</script>

{#if totalPages > 1}
	<nav class="pagination" aria-label="Paginação">
		<button class="nav-button" disabled={page <= 1} onclick={() => onPageChange(page - 1)}>
			<ChevronLeft size={16} aria-hidden="true" />
			<span>Anterior</span>
		</button>

		<div class="pages" aria-live="polite">
			{#each pageItems as item (item.kind === 'page' ? item.value : item.key)}
				{#if item.kind === 'page'}
					<button
						class="page-button"
						class:optional={item.optional}
						class:active={item.value === page}
						aria-current={item.value === page ? 'page' : undefined}
						aria-label={`Ir para pagina ${item.value}`}
						disabled={item.value === page}
						onclick={() => onPageChange(item.value)}
					>
						{item.value}
					</button>
				{:else}
					<span class="ellipsis" aria-hidden="true">...</span>
				{/if}
			{/each}
		</div>

		<button class="nav-button" disabled={page >= totalPages} onclick={() => onPageChange(page + 1)}>
			<span>Próximo</span>
			<ChevronRight size={16} aria-hidden="true" />
		</button>
	</nav>
{/if}

<style>
	.pagination {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-sm);
		padding: var(--space-md) 0 var(--space-xs);
		font-size: var(--text-sm);
		color: var(--color-muted);
		flex-wrap: wrap;
	}

	.pages {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-xs);
		background: var(--color-white-alpha-6);
		border: 1px solid var(--color-white-alpha-10);
		border-radius: var(--radius-sm);
		color: var(--color-text);
		min-width: 36px;
		height: 36px;
		padding: 0 12px;
		cursor: pointer;
		transition: background var(--transition-fast);
	}

	.page-button {
		padding: 0;
		font-variant-numeric: tabular-nums;
	}

	.page-button.active {
		background: var(--color-brand);
		border-color: var(--color-brand);
		color: var(--color-on-brand);
		font-weight: var(--fw-bold);
	}

	.ellipsis {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 24px;
		height: 36px;
		color: var(--color-muted);
	}

	button:disabled {
		opacity: 0.45;
		cursor: default;
	}

	@media (max-width: 520px) {
		.pagination {
			width: 100%;
			gap: 8px;
		}

		.pages {
			order: -1;
			width: 100%;
		}

		.nav-button {
			flex: 1 1 0;
			padding-inline: 8px;
		}

		.nav-button span {
			display: none;
		}

		.page-button.optional {
			display: none;
		}
	}
</style>
