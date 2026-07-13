<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A one-line status message. Replaces the `.muted` / `.success` / `.danger`
	 * paragraphs (and their duplicated styles) scattered across every page.
	 * `danger` is announced assertively; the rest are polite.
	 */
	let { variant = 'muted', children } = $props<{
		variant?: 'muted' | 'success' | 'warning' | 'danger';
		children: Snippet;
	}>();
</script>

<p
	class="msg msg--{variant}"
	role="status"
	aria-live={variant === 'danger' ? 'assertive' : 'polite'}
>
	{@render children()}
</p>

<style>
	.msg {
		margin: 0;
		font-size: var(--text-sm);
	}

	.msg--muted {
		color: var(--color-muted);
	}

	.msg--success {
		color: var(--color-brand);
	}

	.msg--warning {
		color: var(--color-warning-text);
	}

	.msg--danger {
		color: var(--color-danger);
	}
</style>
