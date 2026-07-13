<script lang="ts">
	import type { Snippet } from 'svelte';

	/** A highlighted note box (was the repeated `.pending-note`). */
	let { tone = 'brand', children } = $props<{
		tone?: 'brand' | 'warning' | 'danger';
		children: Snippet;
	}>();
</script>

<div class="notice notice--{tone}">
	{@render children()}
</div>

<style>
	.notice {
		margin: 0;
		border-radius: var(--radius);
		padding: 12px 14px;
		color: var(--color-text);
		font-size: var(--text-sm);
	}

	.notice--brand {
		background: var(--color-brand-light);
		border: 1px solid var(--color-brand-alpha-35);
	}

	.notice--warning {
		background: var(--color-warning-bg);
		border: 1px solid var(--color-warning-border);
	}

	.notice--danger {
		background: var(--color-danger-bg);
		border: 1px solid var(--color-danger-border);
	}
</style>
