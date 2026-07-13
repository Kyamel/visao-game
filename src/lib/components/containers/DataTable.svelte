<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A horizontally-scrollable table shell with the shared cell styling. Pages
	 * provide `<thead>`/`<tbody>` as children; the base `table`/`th`/`td` look
	 * (which followed, following and the leaderboard each re-declared) lives here.
	 *
	 * `caption` gives the table an accessible name for screen readers. It is
	 * visually hidden but announced, so always pass a short description of the
	 * table's contents.
	 */
	let { caption, children } = $props<{ caption?: string; children: Snippet }>();
</script>

<div class="table-shell">
	<table>
		{#if caption}
			<caption class="sr-only">{caption}</caption>
		{/if}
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
