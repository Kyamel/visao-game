<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A top-nav link with an active state. `active` also sets `aria-current`, so
	 * assistive tech announces the current page, not just the visual pill.
	 */
	let {
		href,
		active = false,
		children
	} = $props<{ href: string; active?: boolean; children: Snippet }>();
</script>

<!-- href arrives already resolved from the caller. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<a
	{href}
	class="nav-item"
	class:nav-item--active={active}
	aria-current={active ? 'page' : undefined}
>
	{@render children()}
</a>

<style>
	.nav-item {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 40px;
		padding: var(--space-sm) var(--space-md);
		border-radius: var(--radius-full);
		font-size: var(--text-sm);
		font-weight: var(--fw-bold);
		letter-spacing: 0.025em;
		color: var(--color-on-dark-muted);
		text-decoration: none;
		white-space: nowrap;
		transition:
			background var(--transition-fast),
			color var(--transition-fast);
	}

	.nav-item:hover {
		color: #ffffff;
		background: var(--color-white-alpha-10);
	}

	.nav-item:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}

	.nav-item--active {
		background: var(--color-brand);
		color: var(--color-on-brand);
	}

	.nav-item--active:hover {
		background: var(--color-brand-hover);
		color: var(--color-on-brand);
	}
</style>
