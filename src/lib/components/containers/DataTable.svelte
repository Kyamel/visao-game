<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A horizontally-scrollable table shell with the shared cell styling. Pages
	 * provide `<thead>`/`<tbody>` as children; the base `table`/`th`/`td` look
	 * (which followed, following and the leaderboard each re-declared) lives here.
	 */
	let { children } = $props<{ children: Snippet }>();
</script>

<div class="table-shell">
	<table>
		{@render children()}
	</table>
</div>

<style>
	.table-shell {
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	.table-shell :global(th),
	.table-shell :global(td) {
		padding: var(--space-md) var(--space-sm);
		border-bottom: 1px solid var(--color-border);
		text-align: left;
	}

	.table-shell :global(th) {
		color: var(--color-muted);
		font-size: var(--text-sm);
		font-weight: var(--fw-bold);
	}

	/* Cells opted into muted/small text. */
	.table-shell :global(td.muted) {
		color: var(--color-muted);
	}

	.table-shell :global(td.sm) {
		font-size: var(--text-sm);
	}
</style>
