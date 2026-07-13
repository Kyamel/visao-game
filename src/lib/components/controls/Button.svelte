<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		href = undefined,
		type = 'button',
		variant = 'primary',
		size = 'md',
		disabled = false,
		onclick = undefined,
		children
	}: {
		href?: string;
		type?: 'button' | 'submit' | 'reset';
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'main';
		size?: 'md' | 'xl';
		disabled?: boolean;
		onclick?: (event: MouseEvent) => void;
		children: Snippet;
	} = $props();
</script>

{#if href}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a class="button button--{variant} button--{size}" {href} aria-disabled={disabled}>
		{@render children()}
	</a>
{:else}
	<button class="button button--{variant} button--{size}" {type} {disabled} {onclick}>
		{@render children()}
	</button>
{/if}

<style>
	.button {
		box-sizing: border-box;
		border: none;
		border-radius: var(--radius-full);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-sm);
		min-width: 148px;
		min-height: 48px;
		padding: 0 var(--space-lg);
		font-weight: var(--fw-black);
		line-height: 1;
		text-align: center;
		white-space: nowrap;
		cursor: pointer;
		transition:
			background var(--transition-fast),
			border-color var(--transition-fast),
			color var(--transition-fast),
			opacity var(--transition-fast);
		text-decoration: none;
	}

	.button:disabled,
	.button[aria-disabled='true'] {
		opacity: 0.5;
		pointer-events: none;
	}

	.button--xl {
		min-width: 180px;
		min-height: 58px;
		padding: 0 28px;
		font-size: var(--text-base);
	}

	.button--primary {
		background: var(--color-brand);
		color: var(--color-on-brand);
	}

	.button--primary:hover {
		background: var(--color-brand-hover);
	}

	.button--secondary {
		background: var(--color-surface-alt);
		color: var(--color-text);
		border: 1px solid var(--color-border);
	}

	.button--secondary:hover {
		background: var(--color-surface-raise);
	}

	.button--ghost {
		background: transparent;
		color: var(--color-text);
		border: 1px solid var(--color-brand-alpha-35);
	}

	.button--ghost:hover {
		background: var(--color-brand-light);
		color: var(--color-brand-dark);
	}

	.button--danger {
		background: var(--color-danger);
		color: var(--color-on-danger);
	}

	.button--danger:hover {
		background: var(--color-danger-hover);
	}

	.button--main {
		background: linear-gradient(180deg, rgba(179, 126, 255, 0.96), rgba(124, 77, 255, 0.96));
		color: #150724;
		border: 1px solid rgba(168, 109, 255, 0.34);
		box-shadow:
			0 14px 28px rgba(124, 77, 255, 0.24),
			inset 0 1px 0 rgba(240, 229, 255, 0.35);
		font-size: var(--text-lg);
		padding: 0 var(--space-xl);
	}

	.button--main:hover {
		background: linear-gradient(180deg, rgba(190, 142, 255, 0.98), rgba(136, 89, 255, 0.98));
		color: #150724;
	}

	@media (max-width: 520px) {
		.button {
			width: 100%;
		}
	}
</style>
