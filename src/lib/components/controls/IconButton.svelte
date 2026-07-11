<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * An icon-only button. `label` is required and non-optional on purpose: an
	 * icon button with no accessible name is invisible to screen readers, so the
	 * type system makes you provide one.
	 */
	let {
		label,
		onclick,
		type = 'button',
		variant = 'ghost',
		disabled = false,
		children
	} = $props<{
		label: string;
		onclick?: (event: MouseEvent) => void;
		type?: 'button' | 'submit';
		variant?: 'ghost' | 'solid';
		disabled?: boolean;
		children: Snippet;
	}>();
</script>

<button
	{type}
	class="icon-btn icon-btn--{variant}"
	aria-label={label}
	title={label}
	{disabled}
	{onclick}
>
	{@render children()}
</button>

<style>
	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		border: none;
		border-radius: var(--radius-full);
		cursor: pointer;
		color: inherit;
		transition:
			background var(--transition-fast),
			color var(--transition-fast);
	}

	.icon-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.icon-btn:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}

	.icon-btn--ghost {
		background: var(--color-white-alpha-8);
	}

	.icon-btn--ghost:hover:not(:disabled) {
		background: var(--color-brand);
		color: var(--color-on-brand);
	}

	.icon-btn--solid {
		background: var(--color-brand);
		color: var(--color-on-brand);
	}

	.icon-btn--solid:hover:not(:disabled) {
		background: var(--color-brand-hover);
	}
</style>
