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
</script>

{#if totalPages > 1}
	<nav class="pagination" aria-label="Paginação">
		<button disabled={page <= 1} onclick={() => onPageChange(page - 1)}>
			<ChevronLeft size={16} aria-hidden="true" />
			Anterior
		</button>
		<span aria-live="polite">Página {page} de {totalPages}</span>
		<button disabled={page >= totalPages} onclick={() => onPageChange(page + 1)}>
			Próxima
			<ChevronRight size={16} aria-hidden="true" />
		</button>
	</nav>
{/if}

<style>
	.pagination {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-md);
		padding: var(--space-md) 0 var(--space-xs);
		font-size: var(--text-sm);
		color: var(--color-muted);
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: var(--space-xs);
		background: var(--color-white-alpha-6);
		border: 1px solid var(--color-white-alpha-10);
		border-radius: var(--radius-sm);
		color: var(--color-text);
		padding: 6px 14px;
		cursor: pointer;
		transition: background var(--transition-fast);
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
</style>
