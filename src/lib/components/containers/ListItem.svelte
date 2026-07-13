<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A row inside a `List`: a bold label (with an optional trailing badge), an
	 * optional line of muted meta, and an optional action on the right. Replaces
	 * the `.item`/`.item-info`/`.item-label`/`.item-meta` markup that pages hand-
	 * rolled per list.
	 */
	let { label, meta, badge, action } = $props<{
		label: Snippet;
		meta?: Snippet;
		badge?: Snippet;
		action?: Snippet;
	}>();
</script>

<li class="item">
	<div class="item__info">
		<span class="item__label">
			{@render label()}
			{#if badge}{@render badge()}{/if}
		</span>
		{#if meta}<span class="item__meta">{@render meta()}</span>{/if}
	</div>
	{#if action}<div class="item__action">{@render action()}</div>{/if}
</li>

<style>
	.item {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: var(--space-md);
		padding: var(--space-sm) 0;
		border-bottom: 1px solid var(--color-border);
	}

	.item:last-child {
		border-bottom: none;
	}

	.item__info {
		display: grid;
		gap: 2px;
		min-width: 0;
	}

	.item__label {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		flex-wrap: wrap;
		font-weight: var(--fw-black);
		word-break: break-all;
	}

	.item__meta {
		color: var(--color-muted);
		font-size: var(--text-sm);
	}
</style>
