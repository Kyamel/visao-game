<script lang="ts">
	/**
	 * A keyboard-only shortcut to the main content. Visually hidden until focused,
	 * so the first Tab on any page jumps a screen-reader or keyboard user past the
	 * nav. Target the `href` at the id of the page's `<main>`.
	 */
	let { href = '#main-content', label = 'Pular para o conteúdo' } = $props<{
		href?: string;
		label?: string;
	}>();
</script>

<!-- An in-page anchor (#main-content), not a route — resolve() does not apply. -->
<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
<a class="skip-link" {href}>{label}</a>

<style>
	.skip-link {
		position: absolute;
		left: var(--space-sm);
		top: var(--space-sm);
		z-index: 100;
		padding: var(--space-sm) var(--space-md);
		border-radius: var(--radius);
		background: var(--color-brand);
		color: var(--color-on-brand);
		font-weight: var(--fw-bold);
		text-decoration: none;
		/* Off-screen until focused. */
		transform: translateY(-200%);
		transition: transform var(--transition-fast);
	}

	.skip-link:focus-visible {
		transform: translateY(0);
		outline: 2px solid var(--color-on-brand);
		outline-offset: 2px;
	}
</style>
