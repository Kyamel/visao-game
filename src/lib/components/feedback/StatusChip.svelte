<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		variant = 'default',
		children
	}: {
		variant?: 'default' | 'verified' | 'pending' | 'current';
		children: Snippet;
	} = $props();
</script>

<span
	class="chip"
	class:chip--verified={variant === 'verified'}
	class:chip--pending={variant === 'pending'}
	class:chip--current={variant === 'current'}
>
	{@render children()}
</span>

<style>
	.chip {
		display: inline-flex;
		min-height: 32px;
		align-items: center;
		border-radius: var(--radius-full);
		padding: 0 12px;
		background: var(--color-surface-alt);
		color: var(--color-muted);
		font-size: var(--text-sm);
	}

	.chip--verified {
		background: var(--color-brand-light);
		color: var(--color-brand-dark);
	}

	.chip--pending {
		background: color-mix(in srgb, var(--color-warning, #f59e0b) 16%, white);
		color: #8a5a00;
	}

	/* A compact, solid brand pill — e.g. "this session". */
	.chip--current {
		min-height: 0;
		padding: 2px 8px;
		background: var(--color-brand);
		color: var(--color-on-brand);
		font-size: var(--text-xs);
		font-weight: var(--fw-black);
		white-space: nowrap;
	}
</style>
